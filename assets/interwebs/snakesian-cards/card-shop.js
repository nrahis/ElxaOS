/* ============================================
   SNAKESIAN CARD EXCHANGE — Shop Logic
   ============================================
   Handles purchasing (via ElxaCorp payment system),
   pack opening, collection storage, and collection viewing.
   ============================================ */

(function() {
  'use strict';

  // Image path — resolved from the ElxaOS root since the browser
  // injects site HTML into the main document's DOM
  var IMAGE_PATH = 'assets/interwebs/snakesian-cards/images/';

  // ==========================================
  // COLLECTION STORAGE (backed by inventoryService)
  // ==========================================
  var STORAGE_KEY = 'elxaOS-card-collection'; // localStorage fallback key

  function isInventoryAvailable() {
    return typeof elxaOS !== 'undefined' && elxaOS.inventoryService && elxaOS.inventoryService._ready;
  }

  function loadCollection() {
    if (isInventoryAvailable()) {
      var cards = elxaOS.inventoryService.getItems('cards');
      var collection = {};
      cards.forEach(function(c) {
        if (c.cardId) collection[c.cardId] = (collection[c.cardId] || 0) + (c.quantity || 1);
      });
      return collection;
    }
    // Fallback to localStorage
    try {
      var data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch (e) {
      console.warn('Failed to load card collection:', e);
      return {};
    }
  }

  function saveCollection(collection) {
    if (isInventoryAvailable()) return; // inventoryService handles persistence
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
    } catch (e) {
      console.warn('Failed to save card collection:', e);
    }
  }

  // Sync fallback — used only when inventoryService is unavailable
  function addCardsToCollectionSync(cards) {
    var collection = loadCollection();
    cards.forEach(function(card) {
      if (collection[card.id]) {
        collection[card.id]++;
      } else {
        collection[card.id] = 1;
      }
    });
    saveCollection(collection);
    return collection;
  }

  // Async path — adds cards to inventoryService
  async function addCardsToCollection(cards) {
    if (!isInventoryAvailable()) {
      return addCardsToCollectionSync(cards);
    }

    var quantities = new Map();
    cards.forEach(function(card) {
      quantities.set(card, (quantities.get(card) || 0) + 1);
    });
    var inventory = elxaOS.inventoryService;
    for (var [card, quantity] of quantities) {
      var existing = inventory.getItems('cards').find(entry => entry.cardId === card.id);
      if (existing) {
        await elxaOS.inventoryService.updateItem('cards', existing.id, {
          quantity: (existing.quantity || 1) + quantity
        });
      } else {
        await elxaOS.inventoryService.addItem('cards', {
          cardId: card.id,
          name: card.name,
          rarity: card.rarity,
          seriesId: card.set,
          quantity: quantity,
          acquiredFrom: 'pack-opening',
          acquiredDate: new Date().toISOString().split('T')[0]
        });
      }
    }
    return loadCollection();
  }

  // Migrate existing localStorage cards to inventoryService (runs once)
  async function migrateLocalStorageCards() {
    if (!isInventoryAvailable()) return;

    var existingCards = elxaOS.inventoryService.getItems('cards');
    if (existingCards.length > 0) return; // Already has cards, skip migration

    try {
      var data = localStorage.getItem(STORAGE_KEY);
      if (!data) return;

      var collection = JSON.parse(data);
      var cardIds = Object.keys(collection);
      if (cardIds.length === 0) return;

      console.log('Migrating ' + cardIds.length + ' card types from localStorage to inventoryService...');

      for (var i = 0; i < cardIds.length; i++) {
        var cardId = cardIds[i];
        var count = collection[cardId];
        // Look up card data from catalog if available
        var catalogEntry = null;
        if (typeof CARD_CATALOG !== 'undefined') {
          for (var j = 0; j < CARD_CATALOG.length; j++) {
            if (CARD_CATALOG[j].id === cardId) { catalogEntry = CARD_CATALOG[j]; break; }
          }
        }

        await elxaOS.inventoryService.addItem('cards', {
          cardId: cardId,
          name: catalogEntry ? catalogEntry.name : cardId,
          rarity: catalogEntry ? catalogEntry.rarity : 'common',
          seriesId: catalogEntry ? (catalogEntry.series || null) : null,
          quantity: count,
          acquiredFrom: 'migrated-from-localStorage',
          acquiredDate: new Date().toISOString().split('T')[0]
        });
      }

      // Clear localStorage after successful migration
      localStorage.removeItem(STORAGE_KEY);
      console.log('Card collection migration complete!');
    } catch (e) {
      console.warn('Failed to migrate card collection:', e);
    }
  }

  // ==========================================
  // FINANCE INTEGRATION (for balance display)
  // ==========================================

  function isFinanceReady() {
    return typeof elxaOS !== 'undefined' && elxaOS.financeService && elxaOS.financeService.isReady();
  }

  function getCheckingBalance() {
    if (!isFinanceReady()) return null;
    var balances = elxaOS.financeService.getAccountBalancesSync();
    return balances ? balances.checking : null;
  }

  function updateBalanceDisplay() {
    var balance = getCheckingBalance();
    var label = typeof balance === 'number' ? 'Checking · $' + balance.toFixed(2) + ' snakes' : 'Bank balance unavailable';
    for (var id of ['sceBalanceDisplay', 'scePackBalance']) {
      var el = document.getElementById(id);
      if (el && el.textContent !== label) el.textContent = label;
    }
  }

  // ==========================================
  // NAVIGATION
  // ==========================================

  // Currently selected series key (null = showing series grid)
  var currentSeries = null;

  function showSection(section) {
    var shopSection = document.getElementById('sceShopSection');
    var collectionSection = document.getElementById('sceCollectionSection');
    var arenaSection = document.getElementById('sceArenaSection');
    var navLinks = document.querySelectorAll('.sce-shop-nav-link');

    navLinks.forEach(function(link) {
      var selected = link.dataset.section === section;
      link.classList.toggle('active', selected);
      if (selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    shopSection.style.display = 'none';
    collectionSection.style.display = 'none';
    if (arenaSection) arenaSection.style.display = 'none';

    if (section === 'collection') {
      collectionSection.style.display = 'block';
      renderCollection();
    } else if (section === 'arena') {
      if (arenaSection) arenaSection.style.display = 'block';
      if (typeof window.arenaInit === 'function') window.arenaInit();
    } else {
      shopSection.style.display = 'block';
      showSeriesView();
    }
  }

  // ==========================================
  // SERIES NAVIGATION
  // ==========================================

  function renderSeriesGrid() {
    var grid = document.getElementById('sceSeriesGrid');
    if (!grid) return;

    grid.innerHTML = '';
    SERIES_LIST.forEach(function(series) {
      var card = document.createElement('button');
      card.className = 'sce-series-card';
      card.dataset.series = series.key;
      card.innerHTML =
        '<span class="sce-series-cover"><img class="sce-series-card-img" src="' + series.image + '" alt=""></span>' +
        '<div class="sce-series-card-info">' +
          '<div class="sce-series-card-count">' + series.cardCount + ' cards in set</div>' +
          '<div class="sce-series-card-name">' + series.name + '</div>' +
          '<div class="sce-series-card-desc">' + series.description + '</div>' +
          '<span class="sce-series-link">Browse packs &rarr;</span>' +
        '</div>';
      grid.appendChild(card);
    });
  }

  function showSeriesView() {
    currentSeries = null;
    document.getElementById('sceSeriesView').style.display = 'block';
    document.getElementById('scePackView').style.display = 'none';
  }

  function showPackView(seriesKey) {
    var series = SERIES_CONFIG[seriesKey];
    if (!series) return;

    currentSeries = seriesKey;
    document.getElementById('sceBoosterPacks').innerHTML = Object.entries(PACK_CONFIG).map(function([key, pack]) {
      return `<article class="sce-pack sce-pack--${key}">
        <div class="sce-wrapper-art" aria-hidden="true"><div class="sce-wrapper">
          <img src="${series.image}" alt=""><b>${pack.name}</b></div></div>
        <div class="sce-pack-details"><h3>${pack.name}</h3>
          <p>${pack.cardCount} cards · ${pack.guaranteedRarity ? 'All Rare or better' : 'Mixed rarities'}</p>
          <button class="sce-pack-buy" data-pack="${key}">Buy pack · $${pack.price.toFixed(2)}</button>
        </div></article>`;
    }).join('');
    updateBalanceDisplay();
    document.getElementById('sceSeriesView').style.display = 'none';
    document.getElementById('scePackView').style.display = 'block';
    document.getElementById('scePackViewSeriesName').textContent = series.name;
    document.getElementById('scePackViewSeriesCount').textContent = series.cardCount + ' cards in set';
  }

  // ==========================================
  // PURCHASE FLOW (uses ElxaCorp Payment System)
  // ==========================================

  function purchasePack(packType) {
    var config = PACK_CONFIG[packType];
    if (!config) return;

    var series = currentSeries;
    var seriesLabel = SERIES_CONFIG[series].name + ' ';
    var shop = document.querySelector('.sce-shop-root');

    // Use the shared ElxaCorp payment dialog (same as Sssteam)
    purchaseProduct({
      name: 'SCE ' + seriesLabel + config.name,
      price: '$' + config.price.toFixed(2),
      description: config.description,
      isCardPurchase: true,
      onPaid: async function() {
        var cards = openPack(packType, series);
        await addCardsToCollection(cards);
        if (shop.isConnected) {
          updateBalanceDisplay();
          lastOpenedPack = packType;
          startPackOpening(cards, seriesLabel + config.name);
        }
      },
      cardPurchaseData: {
        packType: packType,
        packName: config.name,
        cardCount: config.cardCount,
        series: series
      }
    });
  }

  // ==========================================
  // PACK OPENING EXPERIENCE
  // ==========================================

  var currentPackCards = [];
  var lastOpenedPack = null;
  var revealedCount = 0;

  function startPackOpening(cards, packName) {
    currentPackCards = cards;
    revealedCount = 0;

    var overlay = document.getElementById('sceOpeningOverlay');
    var cardsContainer = document.getElementById('sceOpeningCards');
    var actionsEl = document.getElementById('sceOpeningActions');
    var titleEl = document.getElementById('sceOpeningTitle');

    titleEl.textContent = packName + ' · Choose a card to reveal';
    actionsEl.style.display = 'none';
    cardsContainer.innerHTML = '';

    // Create face-down cards
    cards.forEach(function(card, index) {
      var cardEl = document.createElement('button');
      cardEl.setAttribute('aria-label', 'Reveal card ' + (index + 1));
      cardEl.className = 'sce-opening-card';
      cardEl.dataset.index = index;
      cardEl.dataset.rarity = card.rarity;
      cardEl.innerHTML =
        '<div class="sce-opening-card-inner">' +
          '<div class="sce-opening-card-face sce-opening-card-back">' +
            '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
              '<polygon points="12,1 15.1,8.5 23,9.5 17,15 18.8,23 12,19 5.2,23 7,15 1,9.5 8.9,8.5" ' +
                'fill="#d4a535" stroke="#8b6914" stroke-width="0.8"/>' +
            '</svg>' +
            '<span class="sce-opening-card-back-label">SCE</span>' +
          '</div>' +
          '<div class="sce-opening-card-face sce-opening-card-front" id="sceRevealSlot' + index + '">' +
          '</div>' +
        '</div>';
      cardsContainer.appendChild(cardEl);
    });

    overlay.style.display = 'flex';
    cardsContainer.firstElementChild?.focus();
  }

  function revealCard(index) {
    var cardEl = document.querySelector('.sce-opening-card[data-index="' + index + '"]');
    if (!cardEl || cardEl.classList.contains('revealed')) return;

    var card = currentPackCards[index];
    var frontSlot = document.getElementById('sceRevealSlot' + index);

    // Render the mini card with correct image path
    var renderedCard = renderCard(card, { imagePath: IMAGE_PATH });
    frontSlot.appendChild(renderedCard);

    // Trigger flip
    cardEl.classList.add('revealed');
    cardEl.setAttribute('aria-label', card.name + ', ' + card.rarity);
    revealedCount++;

    // Update title
    var titleEl = document.getElementById('sceOpeningTitle');
    if (revealedCount < currentPackCards.length) {
      titleEl.textContent = revealedCount + ' / ' + currentPackCards.length + ' revealed \u2014 tap to flip!';
    } else {
      titleEl.textContent = currentPackCards.length + ' cards added to your collection';
      document.getElementById('sceOpeningActions').style.display = 'block';
    }
  }

  function collectCards() {
    currentPackCards = [];
    revealedCount = 0;

    // Close overlay
    document.getElementById('sceOpeningOverlay').style.display = 'none';

    // Update balance
    updateBalanceDisplay();

    document.querySelector('.sce-pack-buy[data-pack="' + lastOpenedPack + '"]')?.focus();
  }

  // ==========================================
  // DYNAMIC CATEGORY FILTERS
  // ==========================================

  function buildCategoryFilters() {
    var filtersEl = document.getElementById('sceCollectionFilters');
    if (!filtersEl) return;

    // Extract unique categories from the card catalog
    var categories = [];
    var seen = {};
    CARD_CATALOG.forEach(function(card) {
      if (!seen[card.category]) {
        seen[card.category] = true;
        categories.push(card.category);
      }
    });

    // Build buttons: "All" first, then one per category
    var html = '<button class="sce-filter-btn active" data-filter="all">All</button>';
    categories.forEach(function(cat) {
      html += '<button class="sce-filter-btn" data-filter="' + cat + '">' + cat + '</button>';
    });

    filtersEl.innerHTML = html;
  }

  // ==========================================
  // COLLECTION VIEWER
  // ==========================================

  var currentFilter = 'all';

  function renderCollection() {
    var grid = document.getElementById('sceCollectionGrid');
    var collection = loadCollection();

    // Filter cards
    var cards = CARD_CATALOG;
    if (currentFilter !== 'all') {
      cards = cards.filter(function(c) { return c.category === currentFilter; });
    }

    // Sort: owned first, then by rarity
    var rarityOrder = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
    cards = [].concat(cards).sort(function(a, b) {
      var aOwned = collection[a.id] ? 1 : 0;
      var bOwned = collection[b.id] ? 1 : 0;
      if (aOwned !== bOwned) return bOwned - aOwned;
      return rarityOrder[a.rarity] - rarityOrder[b.rarity];
    });

    // Update progress
    var totalCards = CARD_CATALOG.length;
    var ownedCards = CARD_CATALOG.filter(card => collection[card.id] > 0).length;
    var pct = totalCards > 0 ? Math.round((ownedCards / totalCards) * 100) : 0;
    document.getElementById('sceCollectionCount').textContent = ownedCards + ' / ' + totalCards + ' collected (' + pct + '%)';
    document.getElementById('sceCollectionBarFill').style.width = pct + '%';

    // Render grid
    grid.innerHTML = '';
    cards.forEach(function(card) {
      var owned = collection[card.id] || 0;
      var slot = document.createElement(owned ? 'button' : 'div');
      slot.className = 'sce-collection-slot ' + (owned ? 'sce-collection-slot--owned' : 'sce-collection-slot--unowned');
      slot.dataset.cardId = card.id;
      slot.dataset.rarity = card.rarity;

      if (owned) {
        slot.innerHTML = '<img loading="lazy" src="' + IMAGE_PATH + 'sets/' + card.set + '/' + card.image + '" alt="">' +
          (owned > 1 ? '<span class="sce-copy-count">×' + owned + '</span>' : '') +
          '<strong>' + card.name + '</strong><small>' + card.rarity + '</small>';
        slot.addEventListener('click', function() { inspectCard(card, owned); });
      } else {
        slot.innerHTML = '<span aria-hidden="true">✦</span><small>' + card.set + ' · ' + card.number + '</small>';
        slot.setAttribute('aria-label', 'Uncollected card ' + card.set + ' ' + card.number);
      }
      grid.appendChild(slot);
    });
  }

  var inspectedSlot = null;

  function inspectCard(cardData, count) {
    inspectedSlot = document.activeElement;
    var overlay = document.getElementById('sceInspectOverlay');
    var content = document.getElementById('sceInspectContent');

    content.innerHTML = '';
    // Render the inspected card with correct image path
    var cardEl = renderCard(cardData, { imagePath: IMAGE_PATH, count: count > 1 ? count : undefined });
    content.appendChild(cardEl);
    overlay.style.display = 'flex';
    overlay.querySelector('.sce-inspect-close').focus();
  }

  // ==========================================
  // EVENT DELEGATION
  // ==========================================

  function init() {
    var root = document.querySelector('.sce-shop-root');
    if (!root) return;

    updateBalanceDisplay();
    buildCategoryFilters();
    renderSeriesGrid();

    function closeInspection() {
      document.getElementById('sceInspectOverlay').style.display = 'none';
      inspectedSlot?.focus();
    }
    root.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && e.target.closest('.sce-inspect-overlay')) {
        e.stopPropagation();
        closeInspection();
      }
    });

    // Main click handler
    root.addEventListener('click', function(e) {
      // Nav links
      var navLink = e.target.closest('[data-section]');
      if (navLink) {
        showSection(navLink.dataset.section);
        return;
      }

      // Series card click → show packs for that series
      var seriesCard = e.target.closest('.sce-series-card');
      if (seriesCard) {
        showPackView(seriesCard.dataset.series);
        return;
      }

      // Back to series button
      if (e.target.closest('#sceBackToSeries')) {
        showSeriesView();
        return;
      }

      // Pack buy buttons → open payment dialog
      var buyBtn = e.target.closest('.sce-pack-buy');
      if (buyBtn) {
        purchasePack(buyBtn.dataset.pack);
        return;
      }

      // Pack opening — flip a card
      var openingCard = e.target.closest('.sce-opening-card');
      if (openingCard && !openingCard.classList.contains('revealed')) {
        revealCard(parseInt(openingCard.dataset.index));
        return;
      }

      // Collect button
      if (e.target.closest('#sceCollectBtn')) {
        collectCards();
        return;
      }

      // Collection filter buttons
      var filterBtn = e.target.closest('.sce-filter-btn');
      if (filterBtn) {
        document.querySelectorAll('.sce-filter-btn').forEach(function(b) { b.classList.remove('active'); });
        filterBtn.classList.add('active');
        currentFilter = filterBtn.dataset.filter;
        renderCollection();
        return;
      }

      // Close inspect overlay
      if (e.target.closest('.sce-inspect-overlay')) {
        closeInspection();
        return;
      }
    });

    var bus = window.elxaOS?.eventBus;
    bus?.on('finance.accountUpdated', updateBalanceDisplay);
    (window.browserPageCleanup ??= []).push(function() {
      bus?.off('finance.accountUpdated', updateBalanceDisplay);
    });
  }

  // Start when DOM is ready
  init();

  // Run localStorage → inventoryService migration
  migrateLocalStorageCards();

})();
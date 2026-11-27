/* ============================================
   SNAKESIAN CARD EXCHANGE — The Arena
   ============================================
   Turn-based card battle engine.
   Requires: card-catalog.js, card-template.js,
             card-battle-data.js (opponent data)
   ============================================ */

(function() {
  'use strict';
  const pageTimers = document.currentScript?.snoogleTimers || window;

  var IMAGE_PATH = 'assets/interwebs/snakesian-cards/images/';

  // ==========================================
  // SERVICE HELPERS (mirror card-shop patterns)
  // ==========================================

  function isInventoryAvailable() {
    return typeof elxaOS !== 'undefined' && elxaOS.inventoryService && elxaOS.inventoryService._ready;
  }

  function isFinanceReady() {
    return typeof elxaOS !== 'undefined' && elxaOS.financeService && elxaOS.financeService.isReady();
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
    try {
      var data = localStorage.getItem('elxaOS-card-collection');
      return data ? JSON.parse(data) : {};
    } catch (e) { return {}; }
  }

  function getCardById(id) {
    for (var i = 0; i < CARD_CATALOG.length; i++) {
      if (CARD_CATALOG[i].id === id) return CARD_CATALOG[i];
    }
    return null;
  }

  // Add a card to the player's collection
  async function addCardToCollection(cardId) {
    if (!isInventoryAvailable()) {
      // localStorage fallback
      try {
        var key = 'elxaOS-card-collection';
        var data = localStorage.getItem(key);
        var col = data ? JSON.parse(data) : {};
        col[cardId] = (col[cardId] || 0) + 1;
        localStorage.setItem(key, JSON.stringify(col));
      } catch (e) {}
      return;
    }
    var existing = elxaOS.inventoryService.getItems('cards');
    var entry = null;
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].cardId === cardId) { entry = existing[i]; break; }
    }
    if (entry) {
      await elxaOS.inventoryService.updateItem('cards', entry.id, { quantity: (entry.quantity || 1) + 1 });
    } else {
      var card = getCardById(cardId);
      await elxaOS.inventoryService.addItem('cards', {
        cardId: cardId,
        name: card ? card.name : cardId,
        rarity: card ? card.rarity : 'common',
        quantity: 1,
        acquiredFrom: 'arena-ante',
        acquiredDate: new Date().toISOString().split('T')[0]
      });
    }
  }

  // Remove one copy of a card from the player's collection
  async function removeCardFromCollection(cardId) {
    if (!isInventoryAvailable()) {
      try {
        var key = 'elxaOS-card-collection';
        var data = localStorage.getItem(key);
        var col = data ? JSON.parse(data) : {};
        if (col[cardId] && col[cardId] > 1) {
          col[cardId]--;
        } else {
          delete col[cardId];
        }
        localStorage.setItem(key, JSON.stringify(col));
      } catch (e) {}
      return;
    }
    var existing = elxaOS.inventoryService.getItems('cards');
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].cardId === cardId) {
        if ((existing[i].quantity || 1) > 1) {
          await elxaOS.inventoryService.updateItem('cards', existing[i].id, {
            quantity: existing[i].quantity - 1
          });
        } else {
          await elxaOS.inventoryService.removeItem('cards', existing[i].id);
        }
        return;
      }
    }
  }

  // Pay snakes to the player
  async function paySnakes(amount) {
    if (!isFinanceReady()) return false;
    try {
      var receipt = await elxaOS.financeService.deposit('checking', amount, 'Card Arena winnings');
      return receipt.success;
    } catch (error) {
      console.warn('Arena payout failed', error);
      return false;
    }
  }

  // ==========================================
  // BATTLE STATE
  // ==========================================

  var battle = null; // null when not in battle

  function createBattleState(playerTeam, playerSupport, playerAnte, opponent) {
    // Pick opponent's ante card
    var aiAnteId = opponent.antePool[Math.floor(Math.random() * opponent.antePool.length)];

    // Build fighter arrays with HP tracking
    function buildFighters(cardIds, supportCard) {
      var fighters = cardIds.map(function(id) {
        var card = getCardById(id);
        if (!card) return null;
        // Apply support stat buffs
        var bonusAtk = 0, bonusHp = 0, bonusSpd = 0;
        if (supportCard) {
          var eff = supportCard.supportEffect;
          if (eff) {
            if (eff.stat === 'atk') bonusAtk += eff.value;
            if (eff.stat === 'hp') bonusHp += eff.value;
            if (eff.stat === 'spd') bonusSpd += eff.value;
            if (eff.stat === 'all') { bonusAtk += eff.value; bonusHp += eff.value; bonusSpd += eff.value; }
            if (eff.bonusStats) {
              bonusAtk += eff.bonusStats.atk || 0;
              bonusHp += eff.bonusStats.hp || 0;
              bonusSpd += eff.bonusStats.spd || 0;
            }
          }
        }
        return {
          card: card,
          atk: card.stats.atk + bonusAtk,
          maxHp: card.stats.hp + bonusHp,
          hp: card.stats.hp + bonusHp,
          spd: card.stats.spd + bonusSpd,
          abilityUsed: false,
          stun: 0,
          shield: 0,
          ko: false
        };
      }).filter(Boolean);
      return fighters;
    }

    var playerSupportCard = playerSupport ? getCardById(playerSupport) : null;
    var aiSupportCard = opponent.deck.length > 3 ? getCardById(opponent.deck[3]) : null;
    var aiFighterIds = opponent.deck.slice(0, 3);

    return {
      player: {
        fighters: buildFighters(playerTeam, playerSupportCard),
        support: playerSupportCard,
        active: 0,
        anteCardId: playerAnte
      },
      ai: {
        fighters: buildFighters(aiFighterIds, aiSupportCard),
        support: aiSupportCard,
        active: 0,
        anteCardId: aiAnteId
      },
      opponent: opponent,
      turn: 0,
      phase: 'start',
      log: [],
      firstStrike: null,
      remainingActions: []
    };
  }

  function getActive(side) {
    return battle[side].fighters[battle[side].active];
  }

  function getNextAlive(side) {
    var team = battle[side];
    for (var offset = 1; offset < team.fighters.length; offset++) {
      var index = (team.active + offset) % team.fighters.length;
      if (!team.fighters[index].ko) return index;
    }
    return -1;
  }

  function startTurn() {
    battle.turn++;
    applySupportHeal('player');
    applySupportHeal('ai');
    var speed = getActive('player').spd - getActive('ai').spd;
    var first = battle.firstStrike || ((speed > 0 || (speed === 0 && Math.random() < 0.5)) ? 'player' : 'ai');
    addLog('Round ' + battle.turn + ' · ' + getActive(first).card.name + ' moves first.');
    battle.firstStrike = null;
    battle.remainingActions = first === 'player' ? ['player', 'ai'] : ['ai', 'player'];
    nextAction();
  }

  function nextAction() {
    var side = battle.remainingActions.shift();
    if (!side) {
      startTurn();
      return;
    }
    var fighter = getActive(side);
    if (fighter.stun > 0) {
      fighter.stun--;
      addLog(fighter.card.name + ' is stunned and misses this action.');
      battle.phase = 'resolving';
      renderBattle();
      pageTimers.setTimeout(nextAction, 550);
      return;
    }
    battle.phase = side === 'player' ? 'playerTurn' : 'aiTurn';
    renderBattle();
    if (side === 'ai') {
      pageTimers.setTimeout(function() {
        performAction('ai', aiShouldUseAbility(fighter, getActive('player')));
      }, 550);
    }
  }

  function performAction(side, useAbility) {
    if (!battle || battle.phase !== (side === 'player' ? 'playerTurn' : 'aiTurn')) return;
    var fighter = getActive(side);
    var otherSide = side === 'player' ? 'ai' : 'player';
    if (useAbility && (fighter.abilityUsed || !fighter.card.ability)) return;
    battle.phase = 'resolving';
    if (useAbility) {
      fighter.abilityUsed = true;
      if (side === 'ai') showDialogue('useAbility');
      executeAbility(fighter, side);
    } else {
      addLog(fighter.card.name + ' attacks.');
      hit(getActive(otherSide), fighter.atk);
    }

    // A knockout ends the round for either side. Recoil can knock out the attacker.
    for (var teamSide of [side, otherSide]) {
      var team = battle[teamSide];
      team.fighters.forEach(function(f) {
        if (f.hp <= 0 && !f.ko) {
          f.ko = true;
          f.hp = 0;
          addLog(f.card.name + ' is knocked out!');
        }
      });
      if (!getActive(teamSide).ko) continue;
      var next = getNextAlive(teamSide);
      if (next < 0) {
        battle.phase = 'done';
        showResult(teamSide === 'player' ? 'lose' : 'win');
        return;
      }
      team.active = next;
      battle.remainingActions.length = 0;
      if (team.support?.supportEffect.stat === 'firstStrike') battle.firstStrike = teamSide;
      applySupportSwapHeal(teamSide);
      showDialogue(teamSide === 'player' ? 'playerCardKO' : 'cardKO');
      addLog(getActive(teamSide).card.name + ' steps in.');
    }
    renderBattle();
    pageTimers.setTimeout(nextAction, 600);
  }

  function hit(target, amount) {
    if (target.shield > 0) {
      target.shield--;
      addLog(target.card.name + ' blocks the hit with a shield.');
    } else {
      target.hp = Math.max(0, target.hp - amount);
      addLog(target.card.name + ' takes ' + amount + ' damage.');
    }
  }

  function heal(fighter, amount) {
    var restored = Math.min(amount, fighter.maxHp - fighter.hp);
    fighter.hp += restored;
    addLog(fighter.card.name + ' recovers ' + restored + ' HP.');
  }

  function executeAbility(fighter, side) {
    var ab = fighter.card.ability;
    if (!ab) return;
    var otherSide = side === 'player' ? 'ai' : 'player';
    var target = getActive(otherSide);

    addLog(fighter.card.name + ' uses ' + ab.name + '!');

    switch (ab.type) {
      case 'damage':
        hit(target, ab.value);
        break;

      case 'heal':
        heal(fighter, ab.value);
        break;

      case 'stun':
        target.stun += ab.value;
        addLog(target.card.name + ' will miss its next action.');
        break;

      case 'swap':
        var nextIdx = getNextAlive(otherSide);
        if (nextIdx >= 0) {
          battle[otherSide].active = nextIdx;
          addLog(getActive(otherSide).card.name + ' replaces ' + target.card.name + '.');
          applySupportSwapHeal(otherSide);
        } else {
          addLog('No one to swap to!');
        }
        break;

      case 'buff':
        if (ab.buffStat === 'atk' || ab.buffStat === 'all') fighter.atk += ab.value;
        if (ab.buffStat === 'hp') {
          fighter.maxHp += ab.value;
          fighter.hp += ab.value;
        }
        if (ab.buffStat === 'spd' || ab.buffStat === 'all') fighter.spd += ab.value;
        if (ab.buffStat === 'all') {
          fighter.maxHp += ab.value;
          fighter.hp += ab.value;
        }
        if (ab.bonusSpd) fighter.spd += ab.bonusSpd;
        if (ab.bonusHp) {
          fighter.maxHp += ab.bonusHp;
          fighter.hp += ab.bonusHp;
        }
        addLog('Stats boosted!');
        break;

      case 'shield':
        fighter.shield = ab.value || 1;
        if (ab.bonusHeal) heal(fighter, ab.bonusHeal);
        addLog(fighter.card.name + ' is shielded!');
        break;

      case 'gamble':
        if (Math.random() < ab.chance) {
          if (ab.healOnWin) heal(fighter, ab.value);
          else hit(target, ab.value);
        } else if (ab.recoil) {
          fighter.hp = Math.max(0, fighter.hp - ab.recoil);
          addLog(fighter.card.name + ' takes ' + ab.recoil + ' recoil damage.');
        } else {
          heal(target, Math.abs(ab.altValue));
        }
        break;

      case 'aoe':
        battle[otherSide].fighters.forEach(function(f) {
          if (!f.ko) hit(f, ab.value);
        });
        break;
    }
  }

  // ==========================================
  // SUPPORT CARD HELPERS
  // ==========================================

  function applySupportHeal(side) {
    var support = battle[side].support;
    if (!support || !support.supportEffect) return;
    if (support.supportEffect.stat !== 'heal') return;
    var active = getActive(side);
    if (active.ko) return;
    var healed = Math.min(active.maxHp - active.hp, support.supportEffect.value);
    if (healed > 0) {
      active.hp += healed;
      addLog((side === 'player' ? 'Your ' : '') + support.name + ' heals ' + healed + ' HP!');
    }
  }

  function applySupportSwapHeal(side) {
    var support = battle[side].support;
    if (!support || !support.supportEffect) return;
    if (support.supportEffect.stat !== 'swapHeal') return;
    var active = getActive(side);
    if (active.ko) return;
    var healed = Math.min(active.maxHp - active.hp, support.supportEffect.value);
    if (healed > 0) {
      active.hp += healed;
      addLog(support.name + ' heals ' + healed + ' HP on swap-in!');
    }
  }

  // ==========================================
  // AI DECISION MAKING
  // ==========================================

  function aiShouldUseAbility(aiCard, playerCard) {
    if (aiCard.abilityUsed || !aiCard.card.ability) return false;
    var ab = aiCard.card.ability;
    var difficulty = battle.opponent.difficulty;

    // Easy: 30% chance to use ability when available
    // Medium: use when strategic
    // Hard: always use at best moment

    if (ab.type === 'heal' && aiCard.hp === aiCard.maxHp) return false;
    if (ab.type === 'swap' && getNextAlive('player') < 0) return false;
    if (difficulty === 'easy') {
      return Math.random() < 0.3;
    }

    // Medium + Hard: use ability based on type
    switch (ab.type) {
      case 'heal':
        return aiCard.hp <= aiCard.maxHp * 0.5;
      case 'damage':
        return playerCard.hp <= ab.value + 2 || Math.random() < 0.6;
      case 'stun':
        return playerCard.atk >= 4 || Math.random() < 0.5;
      case 'buff':
        return battle.turn <= 2 || Math.random() < 0.4;
      case 'shield':
        return aiCard.hp <= aiCard.maxHp * 0.6;
      case 'swap':
        return playerCard.hp > playerCard.maxHp * 0.7 && Math.random() < 0.5;
      case 'gamble':
        return Math.random() < 0.5;
      case 'aoe':
        var aliveCount = battle.player.fighters.filter(function(f) { return !f.ko; }).length;
        return aliveCount >= 2 || (difficulty === 'hard' && Math.random() < 0.7);
      default:
        return Math.random() < 0.4;
    }
  }

  // ==========================================
  // BATTLE LOG
  // ==========================================

  function addLog(msg) {
    if (!battle) return;
    battle.log.push(msg);
    // Keep last 6
    if (battle.log.length > 6) battle.log.shift();
  }

  // ==========================================
  // DIALOGUE
  // ==========================================

  var currentDialogue = '';

  function showDialogue(event) {
    if (!battle || !battle.opponent || !battle.opponent.dialogues) return;
    var lines = battle.opponent.dialogues[event];
    if (!lines) return;
    if (Array.isArray(lines)) {
      currentDialogue = lines[Math.floor(Math.random() * lines.length)];
    } else {
      currentDialogue = lines;
    }
  }

  // ==========================================
  // UI RENDERING
  // ==========================================

  var arenaScreen = 'select'; // select, team, ante, battle, result

  function getArenaRoot() {
    return document.getElementById('sceArenaSection');
  }

  function renderArena() {
    var root = getArenaRoot();
    if (!root) return;

    switch (arenaScreen) {
      case 'select': renderOpponentSelect(root); break;
      case 'team': renderTeamBuilder(root); break;
      case 'ante': renderAnteSelect(root); break;
      case 'battle': renderBattle(); break;
      case 'result': break; // handled by showResult
    }
  }

  // --- Opponent Select ---
  var selectedOpponent = null;

  function renderOpponentSelect(root) {
    var collection = loadCollection();
    var owned = CARD_CATALOG.filter(card => card.role === 'fighter' && collection[card.id]).length;
    var locked = owned < 3;
    root.innerHTML = `<div class="arena-select">
      <header class="arena-mast"><div><h1>Card Arena</h1>
        <p>Bring three different fighters. Play a practice match or put a spare card on the table.</p></div>
        <div class="arena-emblem" aria-hidden="true">VS</div>
      </header>
      <div class="sce-heading-row"><h2>Choose an opponent</h2><span>3-on-3 battles</span></div>
      ${locked ? `<div class="arena-gate"><span><b>${owned} of 3 fighters collected.</b> Open packs to complete your team. Support is optional.</span>
        <button class="arena-back-btn" data-section="shop">Visit shop →</button></div>` : ''}
      <div class="arena-opponents">${ARENA_OPPONENTS.map(opp => `
        <button class="arena-opponent-card" data-opponent="${opp.id}" ${locked ? 'disabled' : ''}>
          <img class="arena-opponent-portrait" src="assets/messenger/${opp.portrait}" alt="">
          <span class="arena-opponent-info"><small class="arena-diff-${opp.difficulty}">${opp.difficulty}</small>
          <strong>${opp.name.replaceAll('-', '‑')}</strong><span>${opp.description}</span>
          <b>Wager win · $${opp.reward.toFixed(2)}</b></span>
        </button>`).join('')}</div></div>`;
  }

  // --- Team Builder ---
  var teamFighters = []; // card IDs (max 3)
  var teamSupport = null; // card ID

  function renderTeamBuilder(root) {
    var collection = loadCollection();
    var fighters = [];
    var supports = [];

    CARD_CATALOG.forEach(function(card) {
      if (collection[card.id]) {
        if (card.role === 'fighter') fighters.push(card);
        else if (card.role === 'support') supports.push(card);
      }
    });

    // Sort by rarity
    var ro = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
    fighters.sort(function(a, b) { return ro[b.rarity] - ro[a.rarity]; });
    supports.sort(function(a, b) { return ro[b.rarity] - ro[a.rarity]; });

    var html = '<div class="arena-team">' +
      '<div class="arena-team-header">' +
        '<button class="arena-back-btn" id="arenaBackToSelect">&larr; Back</button>' +
        '<span class="arena-team-title">Build Your Team</span>' +
        '<span class="arena-team-vs">vs ' + selectedOpponent.name + '</span>' +
      '</div>';

    html += '<p class="arena-instructions">Pick three fighters in lineup order. Your first pick leads. Add one support if you like.</p>';
    // Selected slots
    html += '<div class="arena-team-slots">';
    for (var i = 0; i < 3; i++) {
      var fId = teamFighters[i];
      var fCard = fId ? getCardById(fId) : null;
      html += '<div class="arena-slot arena-slot-fighter' + (fCard ? ' arena-slot-filled' : '') + '" data-slot="fighter-' + i + '">' +
        (fCard
          ? '<div class="arena-slot-name">' + fCard.name + '</div><div class="arena-slot-stats">ATK ' + fCard.stats.atk + ' HP ' + fCard.stats.hp + ' SPD ' + fCard.stats.spd + '</div><button class="arena-slot-remove" aria-label="Remove fighter ' + (i + 1) + '" data-remove-fighter="' + i + '">×</button>'
          : '<div class="arena-slot-empty">Fighter ' + (i + 1) + '</div>'
        ) +
      '</div>';
    }
    var sCard = teamSupport ? getCardById(teamSupport) : null;
    html += '<div class="arena-slot arena-slot-support' + (sCard ? ' arena-slot-filled' : '') + '" data-slot="support">' +
      (sCard
        ? '<div class="arena-slot-name">' + sCard.name + '</div><div class="arena-slot-effect">' + sCard.supportEffect.description + '</div><button class="arena-slot-remove" aria-label="Remove support" data-remove-support="1">×</button>'
        : '<div class="arena-slot-empty">Optional support</div>'
      ) +
    '</div></div>';

    // Confirm button
    var ready = teamFighters.length === 3;
    html += '<button class="arena-confirm-btn" id="arenaConfirmTeam"' + (ready ? '' : ' disabled') + '>Confirm Team →</button>';

    // Available fighters
    html += '<div class="arena-pool-label">Your Fighters</div><div class="arena-pool">';
    fighters.forEach(function(card) {
      var selected = teamFighters.indexOf(card.id) >= 0;
      html += '<button aria-pressed="' + selected + '" class="arena-pool-card' + (selected ? ' arena-pool-card-selected' : '') + '" data-pick-fighter="' + card.id + '">' +
        '<div class="arena-pool-card-name">' + card.name + '</div>' +
        '<div class="arena-pool-card-rarity arena-rarity-' + card.rarity + '">' + card.rarity + '</div>' +
        '<div class="arena-pool-card-stats">ATK ' + card.stats.atk + ' HP ' + card.stats.hp + ' SPD ' + card.stats.spd + '</div>' +
        (card.ability ? '<div class="arena-pool-card-ability">' + card.ability.name + ' · ' + card.ability.description + '</div>' : '') +
      '</button>';
    });
    html += '</div>';

    // Available supports
    if (supports.length > 0) {
      html += '<div class="arena-pool-label">Your Support Cards</div><div class="arena-pool">';
      supports.forEach(function(card) {
        var selected = teamSupport === card.id;
        html += '<button aria-pressed="' + selected + '" class="arena-pool-card' + (selected ? ' arena-pool-card-selected' : '') + '" data-pick-support="' + card.id + '">' +
          '<div class="arena-pool-card-name">' + card.name + '</div>' +
          '<div class="arena-pool-card-rarity arena-rarity-' + card.rarity + '">' + card.rarity + '</div>' +
          '<div class="arena-pool-card-effect">' + card.supportEffect.description + '</div>' +
        '</button>';
      });
      html += '</div>';
    }

    html += '</div>';
    root.innerHTML = html;
  }

  // --- Ante Select ---
  var anteCardId = null;

  function renderAnteSelect(root) {
    var collection = loadCollection();
    var available = [];

    CARD_CATALOG.forEach(function(card) {
      if (!collection[card.id]) return;
      var reserved = teamFighters.includes(card.id) || teamSupport === card.id;
      if (reserved && collection[card.id] < 2) return;
      available.push(card);
    });

    var ro = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
    available.sort(function(a, b) { return ro[a.rarity] - ro[b.rarity]; });

    var html = '<div class="arena-ante">' +
      '<div class="arena-team-header">' +
        '<button class="arena-back-btn" id="arenaBackToTeam">&larr; Back</button>' +
        '<span class="arena-team-title">Match stakes</span>' +
      '</div>' +
      '<div class="arena-practice"><div><h3>Practice match</h3><p>Try your lineup. No card or snakes change hands.</p></div>' +
        '<button class="arena-back-btn" id="arenaPractice">Play practice →</button></div>' +
      '<h3>Wager match</h3><p>Stake one spare copy. Win their card and $' + selectedOpponent.reward.toFixed(2) +
      ' snakes, or lose the copy you wager.</p>';

    if (!available.length) html += '<p class="arena-instructions">Every copy is in your lineup. You can still play a practice match.</p>';

    if (anteCardId) {
      var ac = getCardById(anteCardId);
      html += '<div class="arena-ante-chosen">Wagering: <strong>' + ac.name + '</strong> (' + ac.rarity + ')</div>';
    }

    html += '<button class="arena-confirm-btn" id="arenaConfirmAnte"' + (anteCardId ? '' : ' disabled') + '>Start wager match →</button>';

    html += '<div class="arena-pool">';
    available.forEach(function(card) {
      var selected = anteCardId === card.id;
      html += '<button aria-pressed="' + selected + '" class="arena-pool-card' + (selected ? ' arena-pool-card-selected' : '') + '" data-pick-ante="' + card.id + '">' +
        '<div class="arena-pool-card-name">' + card.name + '</div>' +
        '<div class="arena-pool-card-rarity arena-rarity-' + card.rarity + '">' + card.rarity + '</div>' +
        '<div class="arena-pool-card-stats">' +
          (card.role === 'fighter' ? 'ATK ' + card.stats.atk + ' HP ' + card.stats.hp + ' SPD ' + card.stats.spd : card.supportEffect ? card.supportEffect.description : '') +
        '</div>' +
      '</button>';
    });
    html += '</div></div>';
    root.innerHTML = html;
  }

  // --- Battle Screen ---

  function renderBattle() {
    var root = getArenaRoot();
    if (!root || !battle) return;

    var player = getActive('player');
    var actionable = battle.phase === 'playerTurn';
    var ability = player.card.ability;
    var status = actionable ? 'Your move' : battle.phase === 'aiTurn' ? battle.opponent.name + ' is choosing…' : 'Resolving action…';
    root.innerHTML = `<div class="arena-match-header"><div><small>${battle.player.anteCardId ? 'Wager match' : 'Practice match'}</small>
      <h2>You vs. ${battle.opponent.name}</h2></div><b>Round ${battle.turn}</b></div>
      <div class="arena-battle"><div class="arena-battle-field">
        ${renderFighter('ai', battle.opponent.name)}${renderFighter('player', 'Your lineup')}
      </div><div class="arena-battle-panel">
        <div class="arena-command"><small role="status">${status}</small>
          <button class="arena-action-btn" id="arenaAttack" ${actionable ? '' : 'disabled'}>Attack · ${player.atk} damage</button>
          <button class="arena-action-btn arena-btn-ability" id="arenaAbility" ${actionable && ability && !player.abilityUsed ? '' : 'disabled'}>
            ${ability ? ability.name : 'No ability'}${player.abilityUsed ? ' · used' : ''}</button>
          ${ability ? `<p><b>Once per fighter.</b> ${ability.description}</p>` : ''}</div>
        <blockquote class="arena-dialogue">“${currentDialogue}”<cite>${battle.opponent.name}</cite></blockquote>
        <div class="arena-log"><h3>Battle log</h3>${battle.log.map(msg => '<div class="arena-log-entry">' + msg + '</div>').join('')}</div>
      </div></div>`;
  }

  function renderFighter(side, label) {
    var team = battle[side];
    var f = getActive(side);
    return `<section class="arena-lineup arena-lineup--${side}"><small>${label}</small>
      <div class="arena-active-card"><img src="${IMAGE_PATH}sets/${f.card.set}/${f.card.image}" alt="">
        <div><strong>${f.card.name}</strong><span>ATK ${f.atk} · SPD ${f.spd}${f.shield ? ' · Shielded' : ''}${f.stun ? ' · Stunned' : ''}</span>
        <div class="arena-hp-bar"><div style="width:${100 * f.hp / f.maxHp}%"></div></div>
        <span>${f.hp} / ${f.maxHp} HP</span></div></div>
      <div class="arena-bench">${team.fighters.filter(card => card !== f).map(card =>
        `<span class="${card.ko ? 'arena-bench-ko' : ''}">${card.card.name} · ${card.ko ? 'KO' : card.hp + ' HP'}</span>`).join('')}</div>
      ${team.support ? `<div class="arena-support-note">Support · ${team.support.name}</div>` : ''}</section>`;
  }

  async function showResult(outcome) {
    arenaScreen = 'result';
    var root = getArenaRoot();
    var match = battle;
    var win = outcome === 'win';
    var practice = !match.player.anteCardId;
    showDialogue(win ? 'defeat' : 'victory');
    var quote = currentDialogue;
    var result = 'Practice complete. Your cards are safe.';
    if (!practice) {
      if (root) root.innerHTML = '<div class="arena-result" role="status">Settling the wager…</div>';
      if (win) {
        var prize = getCardById(match.ai.anteCardId);
        await addCardToCollection(prize.id);
        var paid = await paySnakes(match.opponent.reward);
        result = 'You won <b>' + prize.name + '</b>. ' + (paid ? '$' + match.opponent.reward.toFixed(2) + ' snakes deposited in checking.' : 'The bank could not credit the cash prize.');
      } else {
        var stake = getCardById(match.player.anteCardId);
        await removeCardFromCollection(stake.id);
        result = 'You lost one copy of <b>' + stake.name + '</b>.';
      }
    }
    battle = null;
    if (!root?.isConnected) return;
    root.innerHTML = `<div class="arena-result"><small>${practice ? 'Practice match' : 'Wager match'} · Round ${match.turn}</small>
      <h1>${win ? 'Victory!' : 'Defeat'}</h1><p>${result}</p>
      <blockquote class="arena-dialogue">“${quote}”<cite>${match.opponent.name}</cite></blockquote>
      <button class="arena-confirm-btn" id="arenaBackToArena">Back to opponents →</button></div>`;
  }

  // ==========================================
  // EVENT HANDLING
  // ==========================================

  function initArena() {
    var root = getArenaRoot();
    if (!root) return;

    if (root.dataset.arenaBound) {
      renderArena();
      return;
    }
    root.dataset.arenaBound = 'true';
    root.addEventListener('click', function(e) {
      // Opponent select
      var oppCard = e.target.closest('.arena-opponent-card');
      if (oppCard && arenaScreen === 'select') {
        var oppId = oppCard.dataset.opponent;
        for (var i = 0; i < ARENA_OPPONENTS.length; i++) {
          if (ARENA_OPPONENTS[i].id === oppId) { selectedOpponent = ARENA_OPPONENTS[i]; break; }
        }
        if (selectedOpponent) {
          teamFighters = [];
          teamSupport = null;
          anteCardId = null;
          arenaScreen = 'team';
          renderArena();
        }
        return;
      }

      // Back to select
      if (e.target.closest('#arenaBackToSelect')) {
        arenaScreen = 'select';
        renderArena();
        return;
      }

      // Pick fighter
      var pickF = e.target.closest('[data-pick-fighter]');
      if (pickF && arenaScreen === 'team') {
        var fId = pickF.dataset.pickFighter;
        var idx = teamFighters.indexOf(fId);
        if (idx >= 0) {
          teamFighters.splice(idx, 1);
        } else if (teamFighters.length < 3) {
          teamFighters.push(fId);
        }
        renderArena();
        return;
      }

      // Remove fighter from slot
      var remF = e.target.closest('[data-remove-fighter]');
      if (remF && arenaScreen === 'team') {
        var rIdx = parseInt(remF.dataset.removeFighter);
        teamFighters.splice(rIdx, 1);
        renderArena();
        return;
      }

      // Pick support
      var pickS = e.target.closest('[data-pick-support]');
      if (pickS && arenaScreen === 'team') {
        var sId = pickS.dataset.pickSupport;
        teamSupport = teamSupport === sId ? null : sId;
        renderArena();
        return;
      }

      // Remove support
      var remS = e.target.closest('[data-remove-support]');
      if (remS && arenaScreen === 'team') {
        teamSupport = null;
        renderArena();
        return;
      }

      // Confirm team
      if (e.target.closest('#arenaConfirmTeam') && teamFighters.length === 3) {
        arenaScreen = 'ante';
        anteCardId = null;
        renderArena();
        return;
      }

      // Back to team
      if (e.target.closest('#arenaBackToTeam')) {
        arenaScreen = 'team';
        renderArena();
        return;
      }

      // Pick ante
      var pickA = e.target.closest('[data-pick-ante]');
      if (pickA && arenaScreen === 'ante') {
        var aId = pickA.dataset.pickAnte;
        anteCardId = anteCardId === aId ? null : aId;
        renderArena();
        return;
      }

      // Confirm ante → START BATTLE
      if (arenaScreen === 'ante' && (e.target.closest('#arenaPractice') || (e.target.closest('#arenaConfirmAnte') && anteCardId))) {
        arenaScreen = 'battle';
        var stake = e.target.closest('#arenaPractice') ? null : anteCardId;
        battle = createBattleState(teamFighters, teamSupport, stake, selectedOpponent);
        currentDialogue = '';
        showDialogue('intro');
        startTurn();
        return;
      }

      // Battle actions
      if (e.target.closest('#arenaAttack')) {
        performAction('player', false);
        return;
      }
      if (e.target.closest('#arenaAbility') && !e.target.closest('#arenaAbility').disabled) {
        performAction('player', true);
        return;
      }

      // Back to arena from results
      if (e.target.closest('#arenaBackToArena')) {
        arenaScreen = 'select';
        battle = null;
        renderArena();
        return;
      }
    });

    renderArena();
  }

  // ==========================================
  // EXPOSE FOR NAV INTEGRATION
  // ==========================================

  window.arenaInit = initArena;
  window.arenaRender = renderArena;

})();
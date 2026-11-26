// =======================================
// ELXASTORE APP CATALOG — Data Only
// =======================================
// To add a new app:
// 1. Push a new entry to window.ELXASTORE_CATALOG (or add to array below)
// 2. Each entry needs: id, name, description, shortDesc, price, priceDisplay,
//    icon (MDI class), author, version, rating, reviewCount, category, tags,
//    features, installerData
// 3. The installerData.gameData.type must match a case in SimpleGame or
//    a registered program launcher in installer-service.js
// =======================================

window.ELXASTORE_CATALOG = [
    {
        id: 'after-hours', name: 'Snakesia After Hours', category: 'Entertainment',
        description: 'Catch four original instrumentals and a call from Pato Sr. on 94.3 The Night Shift. Join Remi and Rita for strange math on 102.5 Player Two, or pull up a chair at Mr. Snake-e’s Workbench for vintage tech on 106.3. Flip to Long Distance for live radio from around the world.',
        shortDesc: 'Tune to The Night Shift, Player Two, Mr. Snake-e’s Workbench, or a favorite internet station.',
        price: 0, priceDisplay: 'Free', icon: 'mdi-radio', author: 'Snakesia Broadcasting',
        version: '1.0', rating: 5, reviewCount: 1, heroColor: '#36574e',
        tags: ['Radio', 'Music', 'Live audio'],
        features: ['Tune into three clock-synced Snakesian stations', 'Add a desktop widget to play, switch stations, and adjust volume', 'Listen in the background while using ElxaOS', 'Switch to real internet stations', 'Save personal stream presets'],
        screenshots: [], reviews: [{ author: 'Pato Sr.', rating: 5, text: 'Sounds good through the one speaker.', helpful: 1 }],
        installerData: { id: 'after-hours', name: 'Snakesia After Hours', description: 'Local and long-distance radio receiver',
            icon: 'mdi-radio', author: 'Snakesia Broadcasting', version: '1.0', source: 'elxastore', gameData: { type: 'after-hours' } }
    },
    {
        id: 'homepage-builder', name: 'HomePage Builder',
        description: 'Stake out a little corner of Xeocities. Pick a wallpaper, write about your favorite things, and decorate the page with spinning ducks. Publish it inside ElxaOS so visitors on this computer can find it in Snoogle and sign your guestbook.',
        shortDesc: 'Build a multi-page Xeocities site with buttons between pages and visit it in Snoogle.',
        price: 0, priceDisplay: 'Free', icon: 'mdi-web', category: 'Creative',
        author: 'ElxaCorp Creative Labs', version: '1.0', rating: 5, reviewCount: 1,
        heroColor: '#3e4281', tags: ['Xeocities', 'Web Design', 'Guestbook'],
        features: ['Add and rearrange sections in one or two columns', 'Choose heading and body fonts and page colors', 'Use image URLs for a banner, wallpaper, and captioned photo album', 'Choose tiled backgrounds, page mascots, and neighborhood links', 'Save drafts and publish to a custom Xeocities address', 'Collect guestbook notes from local visitors'],
        screenshots: [], reviews: [{ author: 'Remi', rating: 5, text: 'I put three ducks on one page. They all spin.', helpful: 2 }],
        installerData: { id: 'homepage-builder', name: 'HomePage Builder', description: 'Xeocities personal homepage editor',
            icon: 'mdi-web', version: '1.0', author: 'ElxaCorp Creative Labs', source: 'elxastore', gameData: { type: 'homepage-builder' } }
    },
    {
        id: 'cursor-workshop',
        name: 'Cursor Workshop',
        description: 'Draw a tiny pointer, pick the exact pixel that clicks, and put it to work on your desktop. Start with a rubber duck or a blank grid. Give links and text their own matching cursors, and keep your favorite sets on the shelf.',
        shortDesc: 'Draw pixel cursors and use them on your ElxaOS desktop.',
        price: 0, priceDisplay: 'Free', icon: 'mdi-cursor-default-outline',
        author: 'ElxaCorp Creative Labs', version: '1.0', category: 'Creative',
        rating: 5, reviewCount: 1, heroColor: '#176762',
        tags: ['Cursors', 'Pixel Art', 'Desktop', 'Personalization'],
        features: ['Draw on a transparent 24 × 24 grid', 'Set the click point and try it on a bullseye', 'Save named sets with optional link and text cursors', 'Apply a set to your desktop or restore the originals'],
        screenshots: [],
        reviews: [{ author: 'Remi', rating: 5, text: 'My duck clicks things with its bill!!', helpful: 1 }],
        installerData: {
            id: 'cursor-workshop', name: 'Cursor Workshop', description: 'Pixel cursor editor',
            icon: 'mdi-cursor-default-outline', version: '1.0', author: 'ElxaCorp Creative Labs',
            source: 'elxastore', gameData: { type: 'cursor-workshop' }
        }
    },
    {
        id: 'melody-studio',
        name: 'Melody Studio',
        description: 'Write and name your own songs. Layer marimba, piano, strings, and synths over a drum kit, duplicate a favorite bar, and hear the whole arrangement. Take apart the startup chime or use a bar of your song as a system sound.',
        shortDesc: 'Compose songs with instruments, drums, and custom system sounds.',
        price: 0,
        priceDisplay: 'Free',
        icon: 'mdi-waveform',
        author: 'ElxaCorp Creative Labs',
        version: '1.0',
        category: 'Creative',
        rating: 5,
        reviewCount: 1,
        tags: ['Music', 'Synthesizer', 'Electronics', 'System Sounds'],
        heroColor: '#285943',
        features: ['Compose up to 64 bars with four instrument parts and shared drums', 'Choose ten instruments and four percussion kits', 'Set the tempo, scale, starting note, and beat grid', 'Save named songs in Documents', 'Inspect waveforms and create system sounds'],
        screenshots: [],
        reviews: [{ author: 'Remi', rating: 5, text: 'My computer quacks when it starts up now.', helpful: 2 }],
        installerData: {
            id: 'melody-studio', name: 'Melody Studio', description: 'Music and system sound editor',
            icon: 'mdi-waveform', version: '1.0', author: 'ElxaCorp Creative Labs',
            source: 'elxastore', gameData: { type: 'melody-studio' }
        }
    },
    // ============================================
    //  SnakeTunes — Music Player
    // ============================================
    {
        id: 'snaketunes',
        name: 'SnakeTunes',
        description: 'The ultimate music player for Snakesia! Browse the SnakeTunes Store to purchase songs and albums from your favorite soundtracks. Build your personal library, create playlists, and enjoy crystal-clear MIDI playback right from your desktop. Published by SnakeBite Entertainment.',
        shortDesc: 'Buy, collect, and play your favorite music.',
        price: 2.995,
        priceDisplay: '5.99 snakes',
        icon: 'mdi-music',
        author: 'SnakeBite Entertainment',
        version: '1.0',
        rating: 4.7,
        reviewCount: 2841,
        category: 'Entertainment',
        tags: ['Music', 'Player', 'Store', 'Playlists', 'MIDI'],
        heroColor: '#c62828',
        features: [
            'Browse and purchase from 12 albums with 430+ tracks',
            'Buy individual songs or full albums at a discount',
            'Build and manage custom playlists',
            'Now Playing bar with playback controls',
            'Crystal-clear soundfont MIDI playback'
        ],
        screenshots: [],
        reviews: [
            { author: 'Remi', rating: 5, text: 'Finally I can listen to music on my computer!! The FF7 soundtrack is amazing.', helpful: 127 },
            { author: 'Mrs. Snake-e', rating: 4, text: 'Very nice app. I wish there were more albums from Snakesian artists though.', helpful: 84 },
            { author: 'Sal', rating: 5, text: 'One Winged Angel on repeat all day. 10/10 would buy again.', helpful: 203 }
        ],
        installerData: {
            id: 'snaketunes',
            name: 'SnakeTunes',
            description: 'Music player and store by SnakeBite Entertainment',
            icon: 'mdi-music',
            version: '1.0',
            author: 'SnakeBite Entertainment',
            source: 'elxastore',
            gameData: { type: 'snaketunes' }
        }
    },
    // ============================================
    //  ElxaCalendar — Desktop Calendar App
    // ============================================
    {
        id: 'elxacalendar',
        name: 'ElxaCalendar',
        description: 'A beautiful calendar app for organizing your life in Snakesia! Switch between Month, Week, and Day views. Create events with color-coded categories like School, Fun, Family, Sports, and Friends. Click any time slot to quickly add an event, and see your whole schedule at a glance. Published by ElxaCorp Software.',
        shortDesc: 'Plan your days with a beautiful calendar.',
        price: 1.995,
        priceDisplay: '3.99 snakes',
        icon: 'mdi-calendar-month',
        author: 'ElxaCorp Software',
        version: '1.0',
        rating: 4.9,
        reviewCount: 1847,
        category: 'Productivity',
        tags: ['Calendar', 'Planner', 'Schedule', 'Events', 'Organizer'],
        heroColor: '#1565c0',
        features: [
            'Month, Week, and Day views with smooth navigation',
            '6 color-coded categories: School, Fun, Family, Sports, Friends, Other',
            'Click any time slot to quickly create events',
            'All-day events for holidays and special occasions',
            'Mini-month navigator and category filters in sidebar',
            'Red "now" line shows current time in Week and Day views'
        ],
        screenshots: [],
        reviews: [
            { author: 'Remi', rating: 5, text: 'Finally I can keep track of all my stuff! The week view is so cool.', helpful: 156 },
            { author: 'Rita', rating: 5, text: 'I love the color categories. Everything looks so organized and pretty!', helpful: 112 },
            { author: 'Mrs. Snake-e', rating: 5, text: 'Very useful for keeping the family schedule. The day view is wonderful.', helpful: 89 }
        ],
        installerData: {
            id: 'elxacalendar',
            name: 'ElxaCalendar',
            description: 'Calendar app by ElxaCorp Software',
            icon: 'mdi-calendar-month',
            version: '1.0',
            author: 'ElxaCorp Software',
            source: 'elxastore',
            gameData: { type: 'elxacalendar' }
        }
    },
    // ============================================
    //  Pixel Studio — Pixel Art Editor
    // ============================================
    {
        id: 'pixel-studio',
        name: 'Pixel Studio',
        description: 'A powerful pixel art editor right on your desktop! Draw with precision tools, work with multiple layers, choose from 10+ curated color palettes (PICO-8, NES, GameBoy, and more), and preview your art as seamless tiles. You can even set your creations as your ElxaOS wallpaper! Published by ElxaCorp Creative Labs.',
        shortDesc: 'Draw pixel art with layers, palettes, and tile preview.',
        price: 3.995,
        priceDisplay: '7.99 snakes',
        icon: 'mdi-palette',
        author: 'ElxaCorp Creative Labs',
        version: '1.0',
        rating: 4.8,
        reviewCount: 1523,
        category: 'Creative',
        tags: ['Art', 'Pixel', 'Drawing', 'Editor', 'Creative'],
        heroColor: '#6a1b9a',
        features: [
            'Full drawing toolset: pencil, eraser, fill, line, rectangle, ellipse',
            '10+ curated palettes including PICO-8, NES, GameBoy, and Endesga',
            'Up to 8 layers with opacity and visibility controls',
            'Tile preview mode — see your art repeat in real-time',
            'Set your pixel art as your ElxaOS desktop wallpaper',
            'Export as PNG at multiple scales (1x to 16x)',
            'Canvas sizes from 8x8 to 128x128'
        ],
        screenshots: [],
        reviews: [
            { author: 'Remi', rating: 5, text: 'I made a little snake sprite and set it as my wallpaper!! This is so cool.', helpful: 89 },
            { author: 'Rita', rating: 5, text: 'The PICO-8 palette is chef\'s kiss. Finally a real art tool for ElxaOS.', helpful: 156 },
            { author: 'Pato Jr.', rating: 4, text: 'Pretty good! I drew a car. The tile mode is addicting.', helpful: 42 }
        ],
        installerData: {
            id: 'pixel-studio',
            name: 'Pixel Studio',
            description: 'Pixel art editor by ElxaCorp Creative Labs',
            icon: 'mdi-palette',
            version: '1.0',
            author: 'ElxaCorp Creative Labs',
            source: 'elxastore',
            gameData: { type: 'pixel-studio' }
        }
    },
];

// ============================================
//  COMING SOON APPS — shown but not installable
// ============================================
window.ELXASTORE_COMING_SOON = [
    {
        id: 'coming_elxanotes',
        name: 'ElxaNotes Pro',
        shortDesc: 'Rich note-taking with folders, tags, and search.',
        icon: 'mdi-notebook-edit',
        category: 'Productivity',
        author: 'ElxaCorp Software',
        heroColor: '#2e7d32'
    },

];

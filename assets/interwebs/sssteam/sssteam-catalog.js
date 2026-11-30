// =======================================
// SSSTEAM GAME CATALOG — Data Only
// =======================================
window.SSSTEAM_CATALOG = [
    {
        id: 'classic_snake',
        name: 'Classic Snake',
        description: 'The timeless classic! Guide your snake to eat food and grow longer, but watch out — one wrong turn and it\'s game over. Simple to learn, impossible to master.',
        shortDesc: 'Pick apples and thread your way through the orchard.',
        price: 0,
        priceDisplay: 'Free to Play',
        icon: '<img src="./assets/interwebs/sssteam/images/classic-snake/card.webp" style="width:1em;height:1em;object-fit:cover" alt="">',
        author: 'ElxaOS Games Studio',
        version: '2.0',
        rating: 4.5,
        reviewCount: 3247,
        tags: ['Arcade', 'Classic', 'Free'],
        heroColor: '#1a5c2a',
        heroImage: './assets/interwebs/sssteam/images/classic-snake/hero.webp',
        cardImage: './assets/interwebs/sssteam/images/classic-snake/card.webp',
        screenshots: [
            { src: './assets/interwebs/sssteam/images/classic-snake/gameplay.webp', caption: 'An apple run in the orchard' }
        ],
        features: [
            'Classic arcade gameplay',
            'Steer with arrows, WASD, the direction pad or a swipe',
            'Pick a Relaxed, Classic or Quick start and speed up every five apples',
            'High score tracking',
            'Retro charm with modern polish'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '8 MB', disk: '2 MB', display: 'VGA (640x480)' },
        reviews: [
            { author: 'Slinky_Steve', rating: 5, text: 'Been playing this since ElxaOS 0.9. Still the best way to waste an afternoon. Pure snake perfection.', helpful: 142 },
            { author: 'CasualGamer99', rating: 4, text: 'Great little time-killer. Wish there were more levels but honestly the simplicity is what makes it.', helpful: 87 },
            { author: 'RetroFan_SS', rating: 5, text: 'They don\'t make \'em like this anymore! Classic gameplay that never gets old.', helpful: 63 }
        ],
        installerData: {
            id: 'snake_game',
            name: 'Classic Snake',
            description: 'The classic Snake game! Control the snake, eat food, grow longer, and try not to crash.',
            icon: '<img src="./assets/interwebs/sssteam/images/classic-snake/card.webp" style="width:1em;height:1em;object-fit:cover" alt="">',
            version: '2.0',
            author: 'ElxaOS Games Studio',
            source: 'sssteam',
            gameData: { type: 'snake_game', speed: 150, boardSize: 20, difficulty: 'normal' }
        }
    },
    {
        id: 'target_game',
        name: 'Target Practice',
        description: 'Step up to the bullseye booth on Snakesia Pier! Tap each painted target or press its number before it drops. Land five hits in a row for a gold bonus and see how many points fit on your 30-second score ticket.',
        shortDesc: 'Pop boardwalk bullseyes and chase a gold streak in 30 seconds.',
        price: 0,
        priceDisplay: 'Free to Play',
        icon: '<img src="./assets/interwebs/sssteam/images/target-practice/card.webp" style="width:1em;height:1em;object-fit:cover" alt="">',
        author: 'ElxaOS Games',
        version: '2.0',
        rating: 3.8,
        reviewCount: 1523,
        tags: ['Arcade', 'Casual', 'Free'],
        heroColor: '#5c1a1a',
        heroImage: './assets/interwebs/sssteam/images/target-practice/hero.webp',
        cardImage: './assets/interwebs/sssteam/images/target-practice/card.webp',
        screenshots: [],
        features: [
            'Two 30-second rounds: Classic Pop-Up and Midway Rails',
            'Illustrated Snakesia Pier booth',
            'Instant targets with mouse, touch or number keys',
            'Gold bonus on every fifth consecutive hit',
            'Score tickets and saved personal best'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '8 MB', disk: '1 MB', display: 'VGA (640x480)' },
        reviews: [
            { author: 'ClickMaster3000', rating: 4, text: 'Simple but surprisingly addictive. My personal best is 280! Try to beat that.', helpful: 98 },
            { author: 'OfficeDrone_42', rating: 4, text: 'Perfect for a quick break between spreadsheets. Don\'t tell my boss.', helpful: 214 }
        ],
        installerData: {
            id: 'target_game',
            name: 'Target Practice',
            description: 'Pop boardwalk bullseyes and chase a personal best in 30 seconds.',
            icon: '<img src="./assets/interwebs/sssteam/images/target-practice/card.webp" style="width:1em;height:1em;object-fit:cover" alt="">',
            version: '2.0',
            author: 'ElxaOS Games',
            source: 'sssteam',
            gameData: { type: 'target_game', difficulty: 'normal' }
        }
    },
    {
        id: 'mail_room_mayhem',
        name: 'Mail Room Mayhem',
        description: 'Welcome to the ElxaCorp mail room! Sort incoming Snakesian mail into the correct departments before time runs out. Use keyboard controls for lightning-fast sorting — but watch out for Pushing Cat, who loves to cause chaos in the mail room!',
        shortDesc: 'Fast-paced Snakesian mail sorting — watch out for the cat!',
        price: 29.99,
        priceDisplay: '$29.99',
        icon: '<img src="./assets/games/mail-room-mayhem/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
        author: 'ElxaCorp Games Division',
        version: '1.0',
        rating: 4.2,
        reviewCount: 876,
        tags: ['Action', 'Arcade', 'Workplace'],
        heroColor: '#1a3b5c',
        heroImage: './assets/interwebs/sssteam/images/mrm/hero.webp',
        cardImage: './assets/interwebs/sssteam/images/mrm/card.webp',
        screenshots: [
            { src: './assets/interwebs/sssteam/images/mrm/mrm1.jpg', caption: 'Sorting the Mail' },
            { src: './assets/interwebs/sssteam/images/mrm/mrm2.jpg', caption: 'Pushing Cat Chaos' },
            { src: './assets/interwebs/sssteam/images/mrm/mrm3.jpg', caption: 'Mail Room Action' }
        ],
        features: [
            'Last Pickup: fill three mailbags before the 90-second pickup',
            'Endless Shift with separate personal bests for each shift',
            'Pushing Cat surprise events',
            'Authentic Snakesian mail content',
            'Progressive difficulty — starts easy, gets intense',
            'Four starting departments, with Classified, VIP and Return available as you progress',
            'Recipient-only letters, illustrated postage and clean-streak bonuses',
            'High score tracking'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '16 MB', disk: '25 MB', display: 'SVGA (800x600)' },
        reviews: [
            { author: 'MailSnake_Pro', rating: 5, text: 'Finally a game that understands the thrill of mail sorting! The Pushing Cat events are hilarious.', helpful: 156 },
            { author: 'ElxaCorp_Intern', rating: 4, text: 'This is literally my job but somehow it\'s more fun as a game?? The keyboard controls are super snappy.', helpful: 203 },
            { author: 'CatLover_2000', rating: 3, text: 'Great game but Pushing Cat knocked my mail off the desk IRL while I was playing. 10/10 immersion.', helpful: 341 }
        ],
        installerData: {
            id: 'mail_room_mayhem',
            name: 'Mail Room Mayhem',
            source: 'sssteam',
            description: 'ElxaCorp\'s Fast-Paced Sorting Challenge - Sort Snakesian mail with keyboard-optimized controls!',
            icon: '<img src="./assets/games/mail-room-mayhem/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
            version: '1.0',
            author: 'ElxaCorp Games Division - Mail Dept.',
            gameData: {
                type: 'mail_room_mayhem',
                features: ['Keyboard-optimized controls', 'Pushing Cat events', 'Snakesian mail content', 'High score tracking'],
                departments: ['Executive', 'Tech', 'Snakesia', 'Recycle'],
                difficulty: 'Progressive - starts easy, gets intense!'
            }
        }
    },
    {
        id: 'sussy_cat',
        name: 'Sussy Cat Adventure',
        description: 'Meet Pushing Cat, the most mischievous little black cat in Snakesia! When his family leaves the house, it\'s time for some serious sus adventures. Sneak around the house, collect items, hide in the secret Sussy Lair, and master the art of being perfectly sus. A cozy stealth game the whole family can enjoy.',
        shortDesc: 'A cozy stealth game starring Snakesia\'s sussiest cat.',
        price: 29.99,
        priceDisplay: '$29.99',
        icon: '<img src="./assets/games/sussycat/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
        author: 'ElxaCorp Games Division',
        version: '1.2',
        rating: 4.7,
        reviewCount: 2103,
        tags: ['Stealth', 'Adventure', 'Family'],
        heroColor: '#2a1f4f',
        heroImage: './assets/interwebs/sssteam/images/sussy-cat/key-heist-cover.webp',
        cardImage: './assets/interwebs/sssteam/images/sussy-cat/key-heist-card.webp',
        screenshots: [
            { src: './assets/interwebs/sssteam/images/sussy-cat/sussy-cat1.jpg', caption: 'Start Screen' },
            { src: './assets/interwebs/sssteam/images/sussy-cat/sussy-cat2.jpg', caption: 'Kitchen Level' },
            { src: './assets/interwebs/sssteam/images/sussy-cat/sussy-cat3.jpg', caption: 'Bedroom & Sussy Lair' }
        ],
        features: [
            '12 missions, from a quick keepsake hunt to the Midnight Heist',
            '6 rooms to explore, including the laundry room and computer den',
            'Scoot under the bedroom quilt to hide and stash stolen prizes',
            'Advanced Plotting mechanic with power-ups',
            'Drag a striped sock, swipe the office chair and pounce for a floppy disk',
            'Dodge the robot vacuum, dry wet paw prints and listen for returning family',
            'Original storybook art and click-to-walk or keyboard controls',
            'Family-friendly stealth gameplay',
            'Save your best score for each mission'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '16 MB (32 MB rec.)', disk: '50 MB', display: 'SVGA (640x480, 256 colors)' },
        reviews: [
            { author: 'PushingCatFan', rating: 5, text: 'The BEST game on ElxaOS, no contest. The plotting mechanic in v1.2 is genius. My cat watched me play and looked offended.', helpful: 412 },
            { author: 'StealthySnake', rating: 5, text: 'Who knew a cat stealth game could be this good? The Sussy Lair mechanic is so creative.', helpful: 178 },
            { author: 'GameDad_Steve', rating: 4, text: 'My kids absolutely love this. We take turns trying to beat each other\'s scores. Family game night winner!', helpful: 265 },
            { author: 'SnakesiaToday', rating: 5, text: 'ElxaCorp Games Division has outdone themselves. A must-play for every ElxaOS user.', helpful: 89 }
        ],
        installerData: {
            id: 'sussy_cat_adventure',
            name: 'Sussy Cat Adventure',
            source: 'sssteam',
            description: 'A Cozy Stealth Game for Kids - Help Pushing Cat collect items while avoiding detection!',
            icon: '<img src="./assets/games/sussycat/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
            version: '1.2',
            author: 'ElxaCorp Games Division',
            gameData: {
                type: 'sussy_cat_game',
                levels: 6,
                rooms: ['Living Room', 'Kitchen', 'Bedroom', 'Bathroom'],
                features: ['Sussy Lair hiding spot', 'Plotting mechanic', 'Illustrated rooms and cat sprites', 'Family-friendly gameplay']
            }
        }
    },
    {
        id: 'snake_deluxe',
        name: 'Snake Deluxe Executive Training Suite',
        description: 'More than a game — it\'s a leadership experience. Guide CEO Snake-E through increasingly complex corporate challenges in this premium snake experience. Features boardroom-approved graphics, executive-grade controls, and a "strategic navigation" mechanic that definitely isn\'t just snake with extra steps.',
        shortDesc: 'Premium corporate snake — leadership has never been this smooth.',
        price: 39.99,
        priceDisplay: '$39.99',
        icon: '<img src="./assets/games/snake-deluxe/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle" alt="">',
        author: 'ElxaCorp Business Solutions',
        version: '3.0',
        rating: 4.4,
        reviewCount: 567,
        tags: ['Strategy', 'Business', 'Premium'],
        heroColor: '#1a1a2e',
        heroImage: './assets/games/snake-deluxe/training-room.webp',
        cardImage: './assets/games/snake-deluxe/training-room.webp',
        screenshots: [],
        features: [
            'Premium "executive-grade" snake gameplay',
            'CEO Snake-E character with business attire',
            'Boardroom-approved visual styling',
            '"Strategic Navigation" mechanics',
            'Ten untimed People Practice conversations about sharing, boundaries and working through disagreements',
            'Multiple difficulty tiers: Intern to CEO',
            'Expense-reportable (check with your manager)'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '32 MB', disk: '75 MB', display: 'SVGA (800x600, 16-bit color)' },
        reviews: [
            { author: 'CEO_SnakeE', rating: 5, text: 'I approved this product myself. It is excellent. Buy it. That\'s not a suggestion.', helpful: 567 },
            { author: 'MiddleMgmt_Mike', rating: 4, text: 'Put it on my expense report as "leadership development software." It wasn\'t questioned.', helpful: 423 },
            { author: 'InternJessie', rating: 5, text: 'My boss told me to play this during my lunch break. I think it counts as professional development??', helpful: 198 },
            { author: 'FinanceDept', rating: 3, text: '$39.99 for snake with a tie on? ...Actually it IS pretty fun. Don\'t tell my team I said that.', helpful: 356 }
        ],
        installerData: {
            id: 'snake_deluxe',
            name: 'Snake Deluxe Executive Training Suite',
            source: 'sssteam',
            description: 'Premium corporate leadership training disguised as the world\'s most sophisticated snake game.',
            icon: '<img src="./assets/games/snake-deluxe/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle" alt="">',
            version: '3.0',
            author: 'ElxaCorp Business Solutions',
            gameData: {
                type: 'snake_deluxe',
                features: ['Executive graphics', 'CEO Snake-E character', 'Corporate challenges'],
                difficulty: 'Intern to CEO progression'
            }
        }
    },
    {
        id: 'chess',
        name: 'Chess for Learners',
        description: 'Pull up a chair at the chess club. Pick a carved piece to see how it moves, choose from three difficulty levels, and take back a turn whenever you want to try another idea.',
        shortDesc: 'Classic chess with beginner-friendly features.',
        price: 25.99,
        priceDisplay: '$25.99',
        icon: '<img src="./assets/interwebs/sssteam/images/chess/card.webp" style="width:1em;height:1em;object-fit:cover" alt="">',
        author: 'ElxaCorp Games Division',
        version: '1.0',
        rating: 4.5,
        reviewCount: 1247,
        tags: ['Strategy', 'Board Game', 'Educational'],
        heroColor: '#5d4037',
        heroImage: './assets/interwebs/sssteam/images/chess/hero.webp',
        cardImage: './assets/interwebs/sssteam/images/chess/card.webp',
        screenshots: [
            { src: './assets/interwebs/sssteam/images/chess/setup.webp', caption: 'Game Setup' },
            { src: './assets/interwebs/sssteam/images/chess/opening.webp', caption: 'Opening Board' },
            { src: './assets/interwebs/sssteam/images/chess/check.webp', caption: 'Finding a way out of check' }
        ],
        features: [
            'Three difficulty levels: Easy, Medium, Hard',
            'Legal move highlighting — see where every piece can go',
            'A piece guide with movement rules and special-move tips',
            'Undo moves — take back mistakes while learning',
            'Multiple board color themes',
            'Captured pieces display with point tracking',
            'Play as White or Black',
            'Illustrated ivory and dark-green chessmen'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '16 MB', disk: '2 MB', display: 'VGA (640x480)' },
        reviews: [
            { author: 'ChessKid42', rating: 5, text: 'My dad got me this and now I can beat him! The move highlights make it so much easier to learn.', helpful: 89 },
            { author: 'SnakeGrandmaster', rating: 4, text: 'Great for learning. Hard mode is actually challenging. Would love to see online multiplayer someday.', helpful: 34 },
            { author: 'PawnStar', rating: 5, text: 'Finally a chess game that teaches you as you play. The piece info tooltips are perfect for beginners.', helpful: 56 },
            { author: 'BoardGameFan_99', rating: 5, text: 'The pixel art pieces are adorable and the different board themes keep things fresh. Worth every snake!', helpful: 122 }
        ],
        installerData: {
            id: 'chess',
            name: 'Chess for Learners',
            description: 'Classic chess with beginner-friendly features',
            source: 'sssteam',
            icon: '<img src="./assets/interwebs/sssteam/images/chess/card.webp" style="width:1em;height:1em;object-fit:cover" alt="">',
            version: '1.0',
            author: 'ElxaCorp Games Division',
            gameData: {
                type: 'chess',
                difficulty: 'easy',
                features: ['move_highlights', 'piece_info', 'undo', 'captured_display']
            }
        }
    },

    // ============================================
    //  QUACKER POND
    // ============================================
    {
        id: 'quacker_pond',
        name: 'Quacker Pond',
        description: 'Welcome to Quacker Pond — your very own duck sanctuary! Hatch eggs, raise adorable ducks, feed and care for them, breed rare color combinations, and build the ultimate flock. Mix duck colors to discover Uncommon, Rare, Epic, and even Legendary breeds. Every duck has a name, a mood, and a price tag — sell your prized quackers for snakes or release them into the wild. Just don\'t forget to clean up after them!\n\nCan you breed the mythical Golden Duck?',
        shortDesc: 'Hatch, breed, and collect ducks — discover rare colors!',
        price: 29.99,
        priceDisplay: '$29.99',
        icon: '<img src="./assets/games/quackers/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
        author: 'ElxaCorp Games Division',
        version: '1.0',
        rating: 4.7,
        reviewCount: 312,
        tags: ['Simulation', 'Casual', 'Collecting'],
        heroColor: '#2e7d32',
        heroImage: './assets/interwebs/sssteam/images/quacker/hatchery-cover.webp',
        cardImage: './assets/interwebs/sssteam/images/quacker/card.webp',
        screenshots: [
            { src: './assets/interwebs/sssteam/images/quacker/hatchery-gameplay.jpg', caption: 'Duck Pond Gameplay' }
        ],
        features: [
            'Hatch ducks from eggs and name your flock',
            'Breed ducks to discover 14+ color varieties',
            'Color mixing system — combine parents for rare offspring',
            'Feed, clean, and keep your ducks happy',
            'Sell rare breeds for big snakes',
            'Animated duck sprites with walking and swimming',
            'Scenic pond backdrop with land and water zones',
            'Hunt for the Legendary Golden Duck (5% chance!)'
        ],
        sysReqs: { os: 'ElxaOS 1.0+', ram: '32 MB', disk: '4 MB', display: 'VGA (640x480)' },
        reviews: [
            { author: 'DuckLover99', rating: 5, text: 'I spent three hours trying to breed a Golden Duck. No regrets. Mr. Quackers is my best friend now.', helpful: 203 },
            { author: 'SnakesiaFarmer', rating: 4, text: 'Great sim! The breeding system is surprisingly deep. Wish I could have more than 8 ducks though.', helpful: 87 },
            { author: 'CasualGamer_Snek', rating: 5, text: 'So relaxing. I just watch my ducks waddle around the pond. 10/10 would quack again.', helpful: 156 },
            { author: 'ColorMixer42', rating: 5, text: 'Finally bred a Purple duck after 20 tries! The color mixing table is genius.', helpful: 94 }
        ],
        installerData: {
            id: 'quacker_pond',
            name: 'Quacker Pond',
            source: 'sssteam',
            description: 'Duck management sim — hatch, breed, collect!',
            icon: '<img src="./assets/games/quackers/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
            version: '1.0',
            author: 'ElxaCorp Games Division',
            gameData: {
                type: 'quacker_pond',
                features: ['hatching', 'breeding', 'feeding', 'cleaning', 'selling']
            }
        }
    }
];
/* SCALE_SWEEPER_ENTRY_START */
window.SSSTEAM_CATALOG.push({
    id: 'scale_sweeper',
    name: 'Scale Sweeper',
    description: 'The ground is crawling with Sussy Snakes and it\'s your job to find them all! Reveal tiles to uncover safe ground \u2014 the numbers tell you how many snakes are hiding nearby. Flag the suspicious spots, clear the safe ones, and whatever you do... don\'t step on a snake!\n\nThree difficulty levels from Beginner (9\u00d79) to Expert (16\u00d730). Classic puzzle gameplay with a Snakesian twist!',
    shortDesc: 'Find the Sussy Snakes! Classic puzzle action, Snakesian style.',
    price: 0,
    priceDisplay: 'Free to Play',
    icon: '<img src="./assets/games/scale-sweeper/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
    author: 'ElxaOS Games Studio',
    version: '1.0',
    rating: 4.3,
    reviewCount: 1876,
    tags: ['Puzzle', 'Classic', 'Free'],
    heroColor: '#3d5a3a',
    heroImage: './assets/interwebs/sssteam/images/scale-sweeper/hero.webp',
    cardImage: './assets/interwebs/sssteam/images/scale-sweeper/card.webp',
    screenshots: [],
    features: [
        'Classic Minesweeper gameplay with Sussy Snakes',
        'Three difficulty levels: Easy, Medium, Hard',
        'Best time tracking per difficulty',
        'First click always safe \u2014 guaranteed opening',
        'Chord reveal for speed-sweeping pros',
        'Cute pixel art Snakesian style',
        'Right-click flagging with counter'
    ],
    sysReqs: { os: 'ElxaOS 1.0+', ram: '8 MB', disk: '1 MB', display: 'VGA (640x480)' },
    reviews: [
        { author: 'PuzzleSnake_42', rating: 5, text: 'Finally a proper sweeper on ElxaOS! The pixel art style is adorable. My best Easy time is 12 seconds.', helpful: 234 },
        { author: 'OfficeWorker_Snek', rating: 4, text: 'Just like the classic but with snakes instead of mines. Way more fun to find sussy snakes than boring old mines.', helpful: 187 },
        { author: 'SpeedRunner_Rita', rating: 5, text: 'Hard mode (16\u00d730, 99 snakes) is BRUTAL. I love it. Chord reveal is a must for competitive times.', helpful: 156 },
        { author: 'CasualGamer_Noodle', rating: 4, text: 'Great free game! Easy mode is perfect for learning. The face button changing expressions is a nice touch.', helpful: 98 }
    ],
    installerData: {
        id: 'scale_sweeper',
        name: 'Scale Sweeper',
        source: 'sssteam',
        description: 'Find the Sussy Snakes! Classic puzzle gameplay.',
        icon: '<img src="./assets/games/scale-sweeper/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
        version: '1.0',
        author: 'ElxaOS Games Studio',
        gameData: {
            type: 'scale_sweeper',
            difficulty: 'easy'
        }
    }
});

window.SSSTEAM_CATALOG.push({
    id: 'orbit_adders',
    name: 'Orbit Adders',
    description: 'The Snakesian space program has put an adder in charge of addition. Pick a lane and drop a number into orbit. Each match adds two tiles together, and the new number can match again before your next drop. See how big a number you can build!',
    shortDesc: 'Drop numbers, double them up, or chase the Fibonacci sequence.',
    price: 0,
    priceDisplay: 'Free to Play',
    icon: '<img src="./assets/games/orbit-adders/icon.png" style="width:1em;height:1em;image-rendering:pixelated" alt="">',
    author: 'ElxaOS Games Studio',
    version: '1.0',
    rating: 5,
    reviewCount: 1,
    tags: ['Puzzle', 'Math', 'Free'],
    heroColor: '#233e54',
    heroImage: './assets/interwebs/sssteam/images/orbit-adders/cover.png',
    screenshots: [
        { src: './assets/interwebs/sssteam/images/orbit-adders/gameplay.jpg', caption: 'A Doubles board in orbit' }
    ],
    features: [
        'Two merge rules with their own saved boards',
        'A flight log showing every addition in your last chain',
        'Next-number preview, one-move undo, and no timer',
        'Click, tap, or use the arrow keys and Enter to drop'
    ],
    sysReqs: { os: 'ElxaOS 1.0+', ram: '8 MB', disk: '1 MB', display: 'VGA (640x480)' },
    reviews: [
        { author: 'Rita_In_Orbit', rating: 5, text: 'I put a 3 next to a 5 and got an 8. There was already a 13 waiting. I am taking full credit for that 21.', helpful: 3 }
    ],
    installerData: {
        id: 'orbit_adders', name: 'Orbit Adders', source: 'sssteam',
        description: 'A space puzzle about doubles, Fibonacci numbers, and addition chains.',
        icon: '<img src="./assets/games/orbit-adders/icon.png" style="width:1em;height:1em;image-rendering:pixelated" alt="">',
        version: '1.0', author: 'ElxaOS Games Studio', gameData: { type: 'orbit_adders' }
    }
});

window.SSSTEAM_CATALOG.push({
    id: 'soda_split', name: 'Soda Split 2048',
    shortDesc: 'Split jellies, chase bottle caps, and ride a Fizz Rush to 2048 and beyond.',
    description: 'Split an 8 into two wobbly 4s to catch a matching pair. Beyond Blueberry Bluff, jump ginger soda vents, slide across mint ice, and work the cherry bottle presses. Roll a 1,048,576 jelly over the final finish line.',
    price: 0, priceDisplay: 'Free to Play',
    icon: '<img src="./assets/games/soda-split/icon.png" style="width:1em;height:1em" alt="">',
    author: 'ElxaOS Games Studio', version: '1.4',
    rating: 5, reviewCount: 1, tags: ['Runner', 'Math', 'Free'],
    heroColor: '#e78894', heroImage: './assets/interwebs/sssteam/images/soda-split/cover.jpg',
    cardImage: './assets/interwebs/sssteam/images/soda-split/card.webp',
    screenshots: [{ src: './assets/interwebs/sssteam/images/soda-split/gameplay.png', caption: 'Splitting a jelly in Strawberry Springs' }],
    features: ['Six candy courses from 2 to 1,048,576', 'Geyser jumps, ice slides and two-step bottle presses', 'Collect gold bottle caps to trigger Fizz Rush', 'Replay each course to complete its three-cap set', 'Infinity Mode with an endless runway and saved gates', 'Number discoveries with powers of two to explore on pause', 'Squishy jelly merges with optional sound', 'Retry any missed gate', 'Mouse, touch, and keyboard controls'],
    sysReqs: { os: 'ElxaOS 1.0+', ram: '8 MB', disk: '1 MB', display: 'VGA (640x480)' },
    reviews: [{ author: 'Rita_In_Orbit', rating: 5, text: 'Split my 512 into two 256s and sent them around a block. I want to try this with my lunch jelly.', helpful: 2 }],
    installerData: {
        id: 'soda_split', name: 'Soda Split 2048', source: 'sssteam', version: '1.4', author: 'ElxaOS Games Studio',
        description: 'Split, jump, and double your jelly along six candy runways.',
        icon: '<img src="./assets/games/soda-split/icon.png" style="width:1em;height:1em" alt="">',
        gameData: { type: 'soda_split' }
    }
});

window.SSSTEAM_CATALOG.push({
    id: 'elxa_test_lab', name: 'Elxa Test Lab', source: 'sssteam',
    shortDesc: 'Drop a CRT through a glass desk. The rubber duck has agreed to supervise.',
    description: 'Arrange a drop test in the Elxa workshop. Move the monitor, shift the desk supports, and find out where the duck lands. Replay your experiment in slow motion.',
    price: 0, priceDisplay: 'Free to Play', version: '0.1', author: 'ElxaOS Games Studio',
    icon: '<img src="./assets/games/elxa-test-lab/icon.png" style="width:1em;height:1em" alt="">',
    tags: ['Sandbox', 'Physics', 'Free'], rating: 5, reviewCount: 1,
    heroColor: '#245950', heroImage: './assets/games/elxa-test-lab/workshop.webp',
    screenshots: [{ src: './assets/games/elxa-test-lab/workshop.webp', caption: 'The glass desk before its first drop test' }],
    features: ['Move and toss props', 'Poke the rubber duck with a glass shard to let the air out', 'Pause, slow motion and one-click retry'],
    sysReqs: { os: 'ElxaOS', ram: '16 MB', disk: '1 MB', display: 'VGA (640x480)' },
    reviews: [{ author: 'Duck_Inspector', rating: 5, text: 'Desk failed inspection. Duck passed.', helpful: 1 }],
    installerData: {
        id: 'elxa_test_lab', name: 'Elxa Test Lab', source: 'sssteam', version: '0.1', author: 'ElxaOS Games Studio',
        description: 'A desktop physics playground with breakable glass and an air-filled rubber duck.',
        icon: '<img src="./assets/games/elxa-test-lab/icon.png" style="width:1em;height:1em" alt="">',
        gameData: { type: 'elxa_test_lab' }
    }
});

/* PADDLE_PANIC_ENTRY_START */
window.SSSTEAM_CATALOG.push({
    id: 'paddle_panic',
    name: 'Paddle Panic',
    description: 'A very serious table tennis simulator! Bounce a ball back and forth against the CPU in this totally-not-Pong arcade classic. Three difficulty modes from Chill to Turbo, rally tracking, particle effects, and the undying question: can you be the first to 7?\n\nFeatures smooth pixel art visuals, satisfying paddle deflection physics, and a ball trail that makes every rally feel cinematic. It\'s Pong. But with PANIC.',
    shortDesc: 'Totally-not-Pong arcade action — first to 7 wins!',
    price: 0,
    priceDisplay: 'Free to Play',
    icon: '<img src="./assets/games/paddle-panic/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
    author: 'ElxaOS Games Studio',
    version: '1.0',
    rating: 4.1,
    reviewCount: 2341,
    tags: ['Arcade', 'Classic', 'Free'],
    heroColor: '#1a1a2e',
    heroImage: './assets/interwebs/sssteam/images/paddle-panic/hero.webp',
    cardImage: './assets/interwebs/sssteam/images/paddle-panic/card.webp',
    screenshots: [],
    features: [
        'Classic Pong gameplay with pixel art style',
        'Three difficulty modes: Chill, Normal, Turbo',
        'Rally counter and longest rally tracking',
        'Particle effects on paddle hits and wall bounces',
        'Ball trail for cinematic rallies',
        'Win/loss record per difficulty',
        'Pause with Escape, resume anytime',
        'First to 7 points wins the match'
    ],
    sysReqs: { os: 'ElxaOS 1.0+', ram: '8 MB', disk: '1 MB', display: 'VGA (640x480)' },
    reviews: [
        { author: 'RetroGamer_Snek', rating: 5, text: 'It\'s Pong. It\'s free. The particle effects are surprisingly satisfying. What more do you want?', helpful: 312 },
        { author: 'TurboChallenger', rating: 4, text: 'Turbo mode is NO JOKE. The CPU becomes a menace. Got a 23-hit rally though, proud of that.', helpful: 187 },
        { author: 'ChillVibes_42', rating: 4, text: 'Perfect lunch break game. Chill mode is exactly what it says — just vibes and bouncing.', helpful: 145 },
        { author: 'PaddlePro_99', rating: 3, text: 'Solid free game but I wish there was a 2-player mode. My sister wants to play too!', helpful: 203 }
    ],
    installerData: {
        id: 'paddle_panic',
        name: 'Paddle Panic',
        source: 'sssteam',
        description: 'A very serious table tennis simulator.',
        icon: '<img src="./assets/games/paddle-panic/icon.png" style="width:1em;height:1em;object-fit:contain;vertical-align:middle">',
        version: '1.0',
        author: 'ElxaOS Games Studio',
        gameData: {
            type: 'paddle_panic',
            difficulty: 'normal'
        }
    }
});

window.SSSTEAM_CATALOG.push({
    id: 'quackers', name: 'Quackformer',
    description: 'Lead Mama Duck across Puddlewick Pond, then cross Princess Fern’s drawbridge into Whistlewind Downs. Race Prince Gustave’s land yacht, then follow a peep into Bellwater Caverns. Ring the sluice bells, ride floating corks and answer Princess Clapper’s downbeat. Follow the water to Brindlewick Harbor and send Admiral Bristlebrush’s ferry on its maiden voyage. Cross to Willowbank Hill, follow the lantern bearers and light Princess Wick’s family pavilion. Ride the lantern kites of Nine-Kite Pass and discover what’s tugging on Prince Tatter’s reel. Follow the eyes into the House of Borrowed Shadows for Prince Vesper’s Red Matinee. Below Willowbank Bridge, weigh the missing shadows in Duchess Rill’s court. Three little quackers are hiding in each course.',
    shortDesc: 'A little pixel platformer starring Mama Duck and her missing quackers.',
    price: 0, priceDisplay: 'Free to Play', author: 'ElxaOS Games Studio', version: '0.9',
    icon: '<img src="./assets/games/quackers-platformer/icon.png" style="width:1em;height:1em;object-fit:contain" alt="">',
    rating: 0, reviewCount: 0, tags: ['Platformer', 'Family', 'Free'],
    heroColor: '#447d70', heroImage: './assets/interwebs/sssteam/images/quackers/cover.webp',
    cardImage: './assets/interwebs/sssteam/images/quackers/cover.webp',
    screenshots: [
        {src: './assets/interwebs/sssteam/images/quackers/gameplay.webp', caption: 'Crossing Puddlewick Pond'},
        {src: './assets/interwebs/sssteam/images/quackers/willow.webp', caption: 'Flapping between the branches of Willow Steps'},
        {src: './assets/interwebs/sssteam/images/quackers/towpath.webp', caption: 'A trellis rescue on the Towpath'},
        {src: './assets/interwebs/sssteam/images/quackers/tollbridge.webp', caption: 'Princess Fern guards the drawbridge'},
        {src: './assets/interwebs/sssteam/images/quackers/laundry.webp', caption: 'A striped sock kicks above Clothesline Climb'},
        {src: './assets/interwebs/sssteam/images/quackers/hayfield.webp', caption: 'Bales roll down Haywire Hill'},
        {src: './assets/interwebs/sssteam/images/quackers/millhouse.webp', caption: 'A flour-dusted passenger on the Crooked Windmill'},
        {src: './assets/interwebs/sssteam/images/quackers/regatta.webp', caption: 'Racing Prince Gustave in the Royal Regatta'},
        {src: './assets/interwebs/sssteam/images/quackers/dripstone.webp', caption: 'Ringing the bell to lift a duckling’s bucket'},
        {src: './assets/interwebs/sssteam/images/quackers/corkworks.webp', caption: 'A high-water stop at the corkworks'},
        {src: './assets/interwebs/sssteam/images/quackers/glowcap.webp', caption: 'Following the low trail through Glowcap Grotto'},
        {src: './assets/interwebs/sssteam/images/quackers/bellows.webp', caption: 'Clapper’s podium catches on its peg'},
        {src: './assets/interwebs/sssteam/images/quackers/red-matinee.webp', caption: 'The eyes follow Vesper’s shadow into the next puppet'},
        {src: './assets/interwebs/sssteam/images/quackers/last-weighing.webp', caption: 'Holding the left tray with a bronze weight in Duchess Rill’s court'}
    ],
    features: ['Thirty-two courses across eight lands and ninety-six little quackers', 'Halfway flags and family photos',
        'Double jumps, tomato stomps and cable lifts', 'Open Fern’s drawbridge and beat Gustave in the Royal Regatta',
        'Raise and drain the caverns to reach hidden ducklings and stop Clapper’s pumps',
        'Ride the rocking boats of Brindlewick Harbor and launch the royal paddle ferry',
        'Pellet scores and fastest clears saved separately for each course'],
    sysReqs: {os: 'ElxaOS 1.0+', ram: '8 MB', disk: '1 MB', display: 'VGA (640x480)'},
    reviews: [],
    installerData: {
        id: 'quackers', name: 'Quackformer', source: 'sssteam', version: '0.9', author: 'ElxaOS Games Studio',
        description: 'Help Mama Duck rescue her little quackers across Puddlewick Pond, Whistlewind Downs, Bellwater Caverns, Brindlewick Harbor, Willowbank Hill, Nine-Kite Pass and beyond the House of Borrowed Shadows to the Court of Missing Things.',
        icon: '<img src="./assets/games/quackers-platformer/icon.png" style="width:1em;height:1em;object-fit:contain" alt="">',
        gameData: {type: 'quackers'}
    }
});

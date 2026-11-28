// Profiles, sponsorship tiers and letters used when visiting the Wildlife Fund.
window.SWF_DATA = {

    // ===== CHARITY INFO =====
    charityName: 'Snakesia Wildlife Fund',
    charityEmail: SWF_MAIL.charityEmail,
    charityFromName: SWF_MAIL.charityFromName,
    charityTagline: 'Protecting Snakesia\'s Most Precious Creatures',

    // ===== DONATION TIERS (USD internally, displayed as snakes) =====
    tiers: [
        { amount: 5,  label: '$10/mo',  badge: 'Friend' },
        { amount: 10, label: '$20/mo',  badge: 'Guardian' },
        { amount: 20, label: '$40/mo',  badge: 'Protector' },
        { amount: 50, label: '$100/mo', badge: 'Champion' }
    ],

    // ===== ANIMALS =====
    animals: {
        elephant: {
            ...SWF_MAIL.animals['elephant'],
            id: 'elephant',
            species: 'Snakesian Forest Elephant',
            image: './assets/interwebs/animal-charity/images/elephant.webp',
            bio: 'Ellie was rescued as a calf after her herd was displaced by flooding in the Snakesian lowlands. Now 8 years old, she loves mud baths, watermelon, and trumpeting at clouds.',
            welcomeMessage: 'Dear Friend,\n\n'
                + 'Thank you SO much for sponsoring Ellie! She may not know your name yet, but trust us — she can sense kindness from miles away (elephants are incredible like that).\n\n'
                + 'Your generous contribution will go directly toward Ellie\'s care: fresh fruit, veterinary checkups, and maintaining her 3-acre habitat at the Snakesia Wildlife Sanctuary.\n\n'
                + 'We\'ll send you monthly updates on how Ellie is doing. Get ready for lots of adorable elephant stories!\n\n'
                + 'With gratitude,\n'
                + 'The Snakesia Wildlife Fund Team\n'
                + 'sponsors@snakesia-wildlife.ex',
            farewellMessage: 'Dear Former Sponsor,\n\n'
                + 'We\'re sorry to see you go! Ellie will miss having you in her corner. Your support made a real difference during your time as a sponsor.\n\n'
                + 'If you ever want to come back, Ellie will be here — probably eating watermelon and splashing in her mud pool.\n\n'
                + 'Thank you for everything,\n'
                + 'The Snakesia Wildlife Fund Team'
        },

        orangutan: {
            ...SWF_MAIL.animals['orangutan'],
            id: 'orangutan',
            species: 'Snakesian Red Orangutan',
            image: './assets/interwebs/animal-charity/images/orangutan.webp',
            bio: 'Mango is a 12-year-old orangutan who was born at the sanctuary. He\'s incredibly clever — he once unscrewed the bolts on his enrichment puzzle in under 30 seconds. His favorite activities include napping in hammocks and stealing hats.',
            welcomeMessage: 'Dear Friend,\n\n'
                + 'Mango just did a little happy dance! OK, we can\'t confirm that, but we KNOW he\'d be thrilled to have you as a sponsor.\n\n'
                + 'Your contribution helps fund Mango\'s enrichment programs (he goes through puzzle toys like candy), his specialized diet, and the upkeep of his treehouse habitat.\n\n'
                + 'Expect monthly updates full of Mango\'s latest antics — fair warning, he\'s a troublemaker in the best way.\n\n'
                + 'Welcome to Team Mango!\n'
                + 'The Snakesia Wildlife Fund Team\n'
                + 'sponsors@snakesia-wildlife.ex',
            farewellMessage: 'Dear Former Sponsor,\n\n'
                + 'Mango will miss you! Well, he\'ll miss anyone who supports his puzzle toy habit. Your sponsorship made a tangible difference in his daily life.\n\n'
                + 'You\'re always welcome back — Mango doesn\'t hold grudges (unless you take his hammock).\n\n'
                + 'Thank you,\n'
                + 'The Snakesia Wildlife Fund Team'
        },

        otter: {
            ...SWF_MAIL.animals['otter'],
            id: 'otter',
            species: 'Snakesian River Otter',
            image: './assets/interwebs/animal-charity/images/otter.webp',
            bio: 'Oliver is a 4-year-old river otter who was found orphaned near Lake Hissington. He\'s the sanctuary\'s resident charmer — always sliding, splashing, and showing off for visitors. He has a favorite rock that he carries everywhere.',
            welcomeMessage: 'Dear Friend,\n\n'
                + 'SQUEAK! That\'s Oliver-speak for "thank you!"\n\n'
                + 'By sponsoring Oliver, you\'re helping maintain his aquatic habitat, fund his (frankly excessive) fish diet, and keep his enrichment pool at the perfect temperature.\n\n'
                + 'Oliver is an absolute delight and we can\'t wait to share his monthly adventures with you. Spoiler: there will be splashing.\n\n'
                + 'Welcome aboard!\n'
                + 'The Snakesia Wildlife Fund Team\n'
                + 'sponsors@snakesia-wildlife.ex',
            farewellMessage: 'Dear Former Sponsor,\n\n'
                + 'Oliver did a sad little squeak when we told him. (OK fine, he was just asking for fish, but we like to think he\'ll miss you.)\n\n'
                + 'Your support truly mattered — every fish, every pool cleaning, every enrichment toy. Thank you for being part of Oliver\'s journey.\n\n'
                + 'Warm regards,\n'
                + 'The Snakesia Wildlife Fund Team'
        },

        owl: {
            ...SWF_MAIL.animals['owl'],
            id: 'owl',
            species: 'Snakesian Great Horned Owl',
            image: './assets/interwebs/animal-charity/images/owl.webp',
            bio: 'Professor Hoot arrived at the sanctuary with a wing injury that prevents him from flying long distances. Despite this, he\'s the most dignified resident — always perched at the highest point, surveying his domain with what can only be described as academic disapproval.',
            welcomeMessage: 'Dear Friend,\n\n'
                + 'Professor Hoot has acknowledged your sponsorship with a slow, dignified blink. In owl language, this is basically a standing ovation.\n\n'
                + 'Your contribution supports Professor Hoot\'s specialized care, including his wing therapy sessions, his (very specific) diet of ethically-sourced rodent treats, and the maintenance of his elevated perching habitat.\n\n'
                + 'Monthly updates incoming — Professor Hoot may look serious, but he\'s full of surprises.\n\n'
                + 'Welcome,\n'
                + 'The Snakesia Wildlife Fund Team\n'
                + 'sponsors@snakesia-wildlife.ex',
            farewellMessage: 'Dear Former Sponsor,\n\n'
                + 'Professor Hoot would like you to know that he understands. He gave a single, solemn hoot when informed of your decision. (He may have just been hooting at a moth, but we choose to interpret it as gratitude.)\n\n'
                + 'Thank you for your support,\n'
                + 'The Snakesia Wildlife Fund Team'
        },

        penguins: {
            ...SWF_MAIL.animals['penguins'],
            id: 'penguins',
            species: 'Snakesian Rock Penguins',
            image: './assets/interwebs/animal-charity/images/penguins.webp',
            bio: 'The Waddle Squad is a group of five rock penguins — Pip, Pop, Percy, Patches, and Pudding. They were rescued from a polluted coastal area and now live in the sanctuary\'s climate-controlled habitat. They do everything together, including their famous synchronized swimming routine.',
            welcomeMessage: 'Dear Friend,\n\n'
                + 'Five little penguins just did a happy waddle! You\'re now the official sponsor of The Waddle Squad — Pip, Pop, Percy, Patches, and Pudding.\n\n'
                + 'Your sponsorship helps maintain their climate-controlled habitat (penguins are VERY particular about temperature), fund their fish supply (5 penguins = a LOT of fish), and support their enrichment activities.\n\n'
                + 'Get ready for quintuple the cuteness in your monthly updates!\n\n'
                + 'Welcome to the Squad!\n'
                + 'The Snakesia Wildlife Fund Team\n'
                + 'sponsors@snakesia-wildlife.ex',
            farewellMessage: 'Dear Former Sponsor,\n\n'
                + 'The Waddle Squad did a sad little huddle when they heard the news. (They may have just been cold. It\'s hard to tell with penguins.)\n\n'
                + 'Your support helped five little penguins thrive, and that\'s something to be proud of. If you ever want to rejoin the Squad, they\'ll be here — probably swimming in circles.\n\n'
                + 'Thank you,\n'
                + 'The Snakesia Wildlife Fund Team'
        },

        'snow-leopard': {
            ...SWF_MAIL.animals['snow-leopard'],
            id: 'snow-leopard',
            species: 'Snakesian Snow Leopard',
            image: './assets/interwebs/animal-charity/images/snow leopard.webp',
            bio: 'Sssylvia is a majestic 6-year-old snow leopard who came to the sanctuary from a closed wildlife park. She\'s elusive, graceful, and has the fluffiest tail in all of Snakesia. She spends most of her time stalking imaginary prey and looking breathtakingly beautiful.',
            welcomeMessage: 'Dear Friend,\n\n'
                + 'Somewhere in her enclosure, Sssylvia just did an elegant flick of her magnificent tail. That\'s her version of a thank you.\n\n'
                + 'Your sponsorship supports Sssylvia\'s specialized care — including her climate-controlled mountain habitat, her enrichment program (she\'s a natural hunter and needs lots of mental stimulation), and her veterinary care.\n\n'
                + 'Snow leopards are among the rarest cats in Snakesia, and your support helps protect this incredible species.\n\n'
                + 'Welcome to Team Sssylvia,\n'
                + 'The Snakesia Wildlife Fund Team\n'
                + 'sponsors@snakesia-wildlife.ex',
            farewellMessage: 'Dear Former Sponsor,\n\n'
                + 'Sssylvia looked into the distance with quiet dignity when she heard. (She does this anyway, but we like to think it was about you.)\n\n'
                + 'Your sponsorship made a real difference for one of Snakesia\'s rarest creatures. Thank you for your time as a supporter.\n\n'
                + 'Gracefully yours,\n'
                + 'The Snakesia Wildlife Fund Team'
        }
    }
};
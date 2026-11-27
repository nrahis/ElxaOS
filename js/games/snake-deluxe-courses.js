// Each drill pairs a Snake route with a separately playable, untimed conversation.
// Wall runs are [column, row, horizontal length, vertical length] on the 15 × 15 floor.
const SnakeDeluxeCourses = [
    {
        name: 'ElxaCorp Lobby', item: 'coffee', cargo: 'coffee cups', quota: 3, value: 10,
        delivery: 'Bring three coffees to the morning meeting.', walls: [], perk: 'speed',
        skill: 'Offering help', scene: 'Coffee on the floor', speaker: 'New trainee',
        setup: 'A trainee spills a cup on the way to their first meeting. They put the empty cup down.',
        line: 'I’m embarrassed. Everyone’s looking, and I don’t know where the towels are.',
        choices: [
            ['“Would you like a hand, or some space?”', 'A hand, please. Could you get the towels? I can wipe it up.', 'You asked first. The trainee got to choose what kind of help felt comfortable.'],
            ['“Towels are under the desk. I can show you.”', 'Yes, show me. I’d like to clean it up myself.', 'One specific piece of information helped them take the next step.'],
            ['“I’ll tell the whole meeting why you’re late.”', 'Wait, please don’t tell everyone. Could you just say I’ll be a minute?', 'They want privacy. You can ask what they want shared before speaking for them.', [
                ['“I can say you’ll be a minute. Want me to leave it at that?”', 'Yes, please. I’d like to tell them myself if it comes up.', 'You checked the exact message before sharing it.'],
                ['“Okay, I’ll leave the message to you. I’ll get towels.”', 'That works. I’ll send the meeting lead a note.', 'You changed your plan when the trainee told you their preference.']
            ]]
        ]
    },
    {
        name: 'The Server Room', item: 'disk', cargo: 'backup disks', quota: 4, value: 15,
        delivery: 'Carry the backups through the aisles of server racks.', walls: [[3,2,1,4],[10,2,1,4],[3,10,1,3],[10,10,1,3]], perk: 'shield',
        skill: 'Asking for clarity', scene: 'Which backup?', speaker: 'Server technician',
        setup: 'Two blue disks sit by the server. Your teammate points between them.',
        line: 'Pass me that one, please. The backup starts in a minute.',
        choices: [
            ['“Both are blue. What does the label say?”', 'Oh! I meant the one marked FRIDAY. Thanks for checking.', 'Naming what was unclear made it easier to get a precise answer.'],
            ['“I’ll read both labels. Say stop at the one you need.”', 'That works. Stop at FRIDAY, please.', 'You offered a way to choose that works from across the room.'],
            ['Hand over the nearer disk.', 'This one says MONDAY. I should have told you the label.', 'The gesture meant different things to you both. Either person can pause and clarify.']
        ]
    },
    {
        name: 'Mrs. Snake-e’s Garden', item: 'flower', cargo: 'blossoms', quota: 5, value: 25,
        delivery: 'Gather blossoms from the paths between the raised beds.', walls: [[2,3,4,1],[9,3,4,1],[2,11,4,1],[9,11,4,1]], perk: 'magnet',
        skill: 'Setting a boundary', scene: 'A quieter job', speaker: 'Mrs. Snake-e',
        setup: 'The mower is loud. You want to help in the garden, and your ears need a break.',
        line: 'Could you stay by the mower and gather the clippings?',
        choices: [
            ['“That spot is too loud for me. I can sort seeds inside.”', 'Yes, the seed packets need sorting. I’ll take the clippings.', 'You named a limit and offered a job you could do comfortably.'],
            ['“I need a quiet break. I’ll check back after the mower stops.”', 'Of course. I’ll come tell you when it’s quiet.', 'You asked for a break and agreed on how to reconnect.'],
            ['“I can’t do the mower job today.”', 'Okay. I’ll ask someone else to cover it.', 'A clear no can stand on its own. Sharing the reason is your choice.']
        ]
    },
    {
        name: 'The Denali Garage', item: 'wrench', cargo: 'wrenches', quota: 5, value: 30,
        delivery: 'Round up the tools for the Denali’s tune-up.', walls: [[2,2,1,5],[5,3,5,1],[12,8,1,5],[5,11,5,1]], perk: 'double',
        skill: 'Taking turns', scene: 'One socket wrench', speaker: 'Garage mechanic',
        setup: 'You both reach for the same wrench. You need it for a wheel, and the mechanic is holding it.',
        line: 'I still need this for two bolts. I thought you were finished.',
        choices: [
            ['“Can I have it after those two bolts?”', 'Yes. I’ll put it on your tray when I finish the second one.', 'A specific handoff gives both people a turn they can plan around.'],
            ['“My wheel is due now. Could we ask if there’s a spare?”', 'Let’s ask together. If there’s only one, we can tell the supervisor about the delay.', 'You explained the time pressure and looked for help together.'],
            ['“But I was here first!”', 'I hear you. I still don’t know what you want me to do with the wrench.', 'You explained why you were frustrated. A next line could be “Can we agree on who goes next?”', [
                ['“Let’s try again. Can you pass it to me after the second bolt?”', 'Yes. I’ll call your name when I put it down.', 'You turned a disagreement about the past into a plan both of you can follow.'],
                ['“I’m frustrated and need a minute. Can we ask the supervisor for help?”', 'Okay. I’ll finish this bolt while you get them.', 'You made space to cool down and asked for help with the handoff.']
            ]]
        ]
    },
    {
        name: 'Snakesia Capital City', item: 'ticket', cargo: 'tickets', quota: 6, value: 35,
        delivery: 'Pick up transit tickets along the city blocks.', walls: [[3,2,2,1],[10,2,2,1],[2,6,1,3],[12,6,1,3],[3,12,2,1],[10,12,2,1]], perk: 'speed',
        skill: 'Checking assumptions', scene: 'A gap in the queue', speaker: 'Passenger',
        setup: 'At the ticket counter, someone steps into the gap in front of you.',
        line: 'Oh. Were you waiting here too? I came back from checking the timetable.',
        choices: [
            ['“Yes. I didn’t know you were coming back.”', 'I can see why. Let’s ask the clerk whose ticket is next.', 'You shared what you knew. The clerk can help clear up the order.'],
            ['“I’d like to keep my place. Can we check with the clerk?”', 'Sure. I think my ticket number is still on the screen.', 'You can speak up for yourself while leaving room for new information.'],
            ['“You did that on purpose.”', 'I didn’t know you were in line. Can I show you my ticket?', 'You could see them step forward. Their reason only became clear when they explained.']
        ]
    },
    {
        name: 'The Math Laboratory', item: 'calculator', cargo: 'calculators', quota: 6, value: 40,
        delivery: 'Collect the calculators for today’s puzzle round.', walls: [[2,3,5,1],[8,5,5,1],[2,9,5,1],[8,11,5,1]], perk: 'double',
        skill: 'Disagreeing together', scene: 'Two answers', speaker: 'Lab partner',
        setup: 'You and your partner have different answers for the same puzzle. Both of you want to explain.',
        line: 'I got 24. You got 18. I’d like to finish showing my steps.',
        choices: [
            ['“Show me your steps, then I’ll show you mine.”', 'Deal. Then we can circle the first step where they differ.', 'Giving each person a turn turns the disagreement into something you can investigate.'],
            ['“Can we write both solutions side by side?”', 'Yes. It’s easier for me to follow that way too.', 'A written comparison gives you both time to think.'],
            ['“I’m losing track. Can we pause for a minute?”', 'Sure. I’ll mark where we stopped.', 'A pause and a bookmark let you return to the same problem.']
        ]
    },
    {
        name: 'Hacker’s Paradise', item: 'chip', cargo: 'chips', quota: 7, value: 45,
        delivery: 'Retrieve the chips from the underground computer lab.', walls: [[2,2,1,4],[2,2,4,1],[10,2,3,1],[12,2,1,4],[2,10,1,3],[2,12,4,1],[10,12,3,1],[12,10,1,3]], perk: 'magnet',
        skill: 'Repairing a mix-up', scene: 'The unplugged screen', speaker: 'Lab teammate',
        setup: 'You unplugged a display to test a cable. A teammate was still using the screen.',
        line: 'My screen went black right in the middle of my demo. I’m frustrated.',
        choices: [
            ['“I unplugged it. I’ll reconnect it. Is there anything else you need?”', 'Thanks. Please give me a minute to find my place again.', 'You named your action, offered a repair and let them say what would help.'],
            ['“I thought it was spare. I’ll check with you next time.”', 'Thank you. Could you also plug it back in now?', 'You made a plan for next time. They also need a fix now.', [
                ['“Yes. I’ll reconnect it now. Tell me when your slides are back.”', 'There they are. Thanks. I need a moment to get ready again.', 'You took a concrete step and checked that the repair worked.'],
                ['“I’m unsure which socket it was. Can you point it out?”', 'The one with the blue label. I’ll watch the screen while you connect it.', 'You can ask for instructions while taking responsibility for the repair.']
            ]],
            ['“You can use mine until yours is back.”', 'Thanks for offering. My slides are on this one, so I need this screen back.', 'An offer can be kind and still miss the need. Their answer tells you what to try next.']
        ]
    },
    {
        name: 'Cat Sanctuary', item: 'fish', cargo: 'fish', quota: 7, value: 50,
        delivery: 'Bring dinner to the sanctuary’s resident cats.', walls: [[3,3,3,1],[9,3,3,1],[7,4,1,2],[3,11,3,1],[9,11,3,1],[7,9,1,2]], perk: 'shield',
        skill: 'Respecting a no', scene: 'Visiting Pushing Cat', speaker: 'Sanctuary volunteer',
        setup: 'You brought a visitor to meet Pushing Cat. The cat curls up in a covered bed.',
        line: 'He’s resting. Please leave him in his bed. I know you came a long way.',
        choices: [
            ['“Okay. Is another cat looking for company?”', 'Yes. The tabby by the window just came over to say hello.', 'You accepted the limit and asked about another way to visit.'],
            ['“I’m disappointed. Can I come back later?”', 'Of course. I can tell you when he’s usually awake.', 'You can say how you feel and still respect the no.'],
            ['“Could we just wake him for one minute?”', 'He still needs to sleep. We could make him a toy while we wait.', 'The limit stays the same. You get to decide whether to stay or come back.']
        ]
    },
    {
        name: 'ElxaCorp Boardroom', item: 'folder', cargo: 'folders', quota: 8, value: 60,
        delivery: 'Gather the meeting folders around the long table.', walls: [[4,4,7,1],[4,10,7,1],[4,5,1,1],[10,9,1,1],[2,7,1,2],[12,6,1,2]], perk: 'double',
        skill: 'Making room to speak', scene: 'An unfinished idea', speaker: 'Project lead',
        setup: 'People start talking while you are explaining your plan. The lead begins to close the meeting.',
        line: 'I think we’ve heard all the ideas. Shall we vote?',
        choices: [
            ['“I had one more point. Can I finish before the vote?”', 'Yes. I’ll hold the vote and give you the floor.', 'You made a specific request for the time you need.'],
            ['“Could you read my written suggestion to the group?”', 'Yes. Pass it over and I’ll read it before we vote.', 'Sharing an idea in writing is another way to participate.'],
            ['“I’d like someone to help me explain my idea.”', 'Choose a partner. We can give you a minute to put it together.', 'Asking for support lets you keep ownership of your idea.']
        ]
    },
    {
        name: 'Snakesia Throne Room', item: 'crown', cargo: 'crowns', quota: 9, value: 100,
        delivery: 'Return the royal crowns to the council chamber.', walls: [[3,2,1,4],[11,2,1,4],[6,3,3,1],[2,9,3,1],[10,9,3,1],[5,12,5,1]], perk: 'magnet',
        skill: 'Finding a shared plan', scene: 'One hall, two plans', speaker: 'Council organizer',
        setup: 'The music group booked the hall to rehearse. The puzzle club booked it for a quiet tournament at the same time.',
        line: 'The musicians need space. The puzzle players need quiet. Both groups have a booking slip.',
        choices: [
            ['“What times can each group move to?”', 'The musicians can start an hour later if they get time to set up. Let’s check with the puzzle club.', 'You found a possible trade and left the decision with both groups.'],
            ['“Is there another quiet room we can offer?”', 'The library is free. I’ll ask the puzzle club whether the tables work for them.', 'You focused on what each group needs and checked whether the alternative fits.'],
            ['“Both slips are valid. Can the booking clerk help?”', 'I’ll bring both slips. The clerk can look for a solution with us.', 'A neutral helper can be part of a fair plan. You don’t have to settle every conflict yourself.']
        ]
    }
];

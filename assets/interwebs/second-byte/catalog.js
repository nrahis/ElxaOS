// The shop's sticker prices are in Snakesian snakes (two snakes per US dollar).
var SECOND_BYTE_STOCK = [
    {
        id: 'coiltalk', name: 'CoilTalk Flip 3', shelf: 'phones', price: 38, type: 'phone', color: 'purple',
        image: 'flip', second: 'flip-open', secondLabel: 'Flip open', year: 2004,
        spec: 'Dual screens · 12-key dial pad', short: 'Translucent purple shell. Very satisfying snap.',
        tested: 'Calls, keypad, both displays and charging dock.', included: 'Desktop charger and battery.',
        wear: 'One dead pixel on the outer clock. The hinge still snaps shut like it means it.',
        note: 'Someone left a unicorn on the home screen. I voted to keep it.', preview: 'phone'
    },
    {
        id: 'graphmaster', name: 'GraphMaster 88', shelf: 'computers', price: 46, type: 'calculator', color: 'blue',
        image: 'calculator', year: 2001, spec: 'Monochrome graphing LCD · 4 × AAA',
        short: 'Slide cover, fresh batteries, one saved parabola.', tested: 'Every key, contrast control and graph trace.',
        included: 'Slide cover and four fresh AAA batteries.', wear: 'A previous owner scratched a tiny π inside the cover.',
        note: 'Left my test equation in Y1. Hit Trace and take it for a walk.', preview: 'calculator'
    },
    {
        id: 'redline', name: 'Redline USB Gamepad', shelf: 'games', price: 24, type: 'gamepad', color: 'red',
        image: 'gamepad', year: 2003, spec: 'USB-A · Twin rumble motors', short: 'Clear red grips. Both rumble motors still kick.',
        tested: 'Both sticks centered, all buttons registered, both motors spun.', included: 'Attached six-foot USB cable.',
        wear: 'Left thumbstick cap is shiny from somebody’s very committed racing career.', note: 'You can see the little weights spin right through the grips.'
    },
    {
        id: 'pocketpix', name: 'PocketPix 2.1', shelf: 'audio', price: 32, type: 'camera', color: 'silver',
        image: 'camera', second: 'duck', secondLabel: 'Duck test shot', year: 2002, spec: '2.1 megapixels · 3× optical zoom',
        short: 'Silver point-and-shoot. Duck photo included.', tested: 'Shutter, flash, zoom, card slot and battery charger.',
        included: 'Wrist strap, 16 MB card and the charger I finally found.', wear: 'Small dent next to the tripod socket.',
        note: 'He was standing perfectly still until the exact moment I pressed the shutter.'
    },
    {
        id: 'field12', name: 'ElxaBook Field 12', shelf: 'computers', price: 145, type: 'laptop', color: 'blue',
        image: 'laptop', year: 2000, spec: '12-inch display · Removable battery', short: 'Blue shell, pointing stick, honest battery report.',
        tested: 'Cold boot, keyboard, pointing stick, ports and battery rundown.', included: 'Power brick and removable battery.',
        wear: 'Polished space bar. Battery lasted one hour and eleven honest minutes.', note: 'A little heavy in a backpack. Stays put on a desk.'
    },
    {
        id: 'bytebeat', name: 'ByteBeat Mini', shelf: 'audio', price: 18, type: 'music player', color: 'blue',
        image: 'mp3', year: 2003, spec: '128 MB · 3.5 mm headphone jack', short: 'Clicky buttons and the original transfer cable.',
        tested: 'Playback, USB transfer and both headphone channels.', included: 'Belt clip and matching transfer cable.',
        wear: 'Scuffed corner by the volume rocker.', note: 'A whole afternoon went into finding the right cable. It comes with the player.'
    },
    {
        id: 'pocketpal', name: 'PocketPal Organizer', shelf: 'computers', price: 29, type: 'organizer', color: 'silver',
        image: 'pda', year: 1999, spec: 'Resistive touchscreen · Green backlight', short: 'Original stylus still clicks into place.',
        tested: 'Touch calibration, calendar, handwriting area and backlight.', included: 'Stylus and snap-on cover.',
        wear: 'Light stylus trails in the handwriting area.', note: 'I tried writing “Wednesday” with my finger. Use the stylus.'
    },
    {
        id: 'clearclick', name: 'ClearClick Ball Mouse', shelf: 'games', price: 8, type: 'ball mouse', color: 'blue',
        image: 'mouse', year: 1998, spec: 'Two buttons · Removable tracking ball', short: 'Clean rollers under an icy-blue shell.',
        tested: 'Both switches and tracking on a cloth mouse pad.', included: 'Captive cable, ball and retaining ring.',
        wear: 'Fine scratches on the underside.', note: 'Please screw the retaining ring back on before showing this to a cat.'
    },
    {
        id: 'pocketline', name: 'PocketLine 120', shelf: 'phones', price: 16, type: 'phone', color: 'blue',
        image: 'candybar', year: 1999, spec: 'Monochrome LCD · Rubber keypad', short: 'Candy-bar handset with a bright green screen.',
        tested: 'Calls, ring speaker, backlight and all twelve dial keys.', included: 'Wall charger and belt holster.',
        wear: 'The 5 key is worn smooth. You can still feel the locating bump.', note: 'Its loudest ring is audible from the stockroom. I checked.'
    },
    {
        id: 'sidescript', name: 'SideScript Q', shelf: 'phones', price: 52, type: 'phone', color: 'teal',
        image: 'slider', year: 2006, spec: 'Landscape display · Slide-out QWERTY', short: 'Teal slider with a surprisingly good keyboard.',
        tested: 'Slide rails, keyboard, charging jack and call audio.', included: 'Wall charger and a soft pouch.',
        wear: 'Tiny nick by the space bar. Slider locks firmly open.', note: 'Typed the whole bench slip on this one with my thumbs.'
    }
];

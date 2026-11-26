// The three synchronized feeds reconstruct one sixteen-second lunch delivery.
var ShiftCameras = (() => {
    const rooms = ['Badge lobby', 'Service hall', 'Break room'];
    const windows = [[2,5], [6,9], [10,13]];
    const clock = t => '12:08:' + String(t).padStart(2, '0');
    function observe(cam, t, scarf) {
        if (t < windows[cam][0] || t > windows[cam][1]) {
            if (cam === 2 && scarf) return 'Pushing Cat is asleep on the high shelf.';
            return ['The badge reader is idle.', 'The service door is closed.', 'The lunch counter is quiet.'][cam];
        }
        return ['Rita badges in with the catering trolley.', 'The trolley holds the service door. Something trails behind it.',
            scarf ? 'A striped scarf hangs from the trolley. Pushing Cat is asleep on the shelf.' : 'A cat slips from behind the trolley and puts two paws on the lunch counter.'][cam];
    }

    function frame(canvas, cam, t, scarf) {
        const c = canvas.getContext('2d');
        const rect = (x,y,w,h,color) => { c.fillStyle=color; c.fillRect(Math.round(x),Math.round(y),w,h); };
        const poly = (points,color) => {
            c.fillStyle=color; c.beginPath(); points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath(); c.fill();
        };
        const label = (text,x,y,color='#ddf1dc') => { c.fillStyle=color; c.font='bold 10px monospace'; c.fillText(text,x,y); };
        const on = t>=windows[cam][0] && t<=windows[cam][1];
        rect(0,0,384,158,'#7d9187'); rect(0,97,384,61,'#52655f');
        for(let i=-4;i<10;i++) poly([[180+i*20,98],[181+i*20,98],[91+i*61,158],[89+i*61,158]],'#677b71');
        for(const y of [104,118,141]) rect(0,y,384,1,'#6e8075');
        rect(0,90,384,6,'#485d57'); rect(0,4,384,5,'#a5b6a4');
        function cat(x,y) {
            rect(x,y,21,8,'#303d38'); rect(x+14,y-6,10,10,'#35453d');
            poly([[x+14,y-5],[x+14,y-11],[x+19,y-6]],'#35453d');
            poly([[x+20,y-6],[x+24,y-11],[x+24,y-5]],'#35453d');
            rect(x+18,y-3,2,2,'#cfdfb9'); rect(x+22,y-3,2,2,'#cfdfb9');
            rect(x-4,y-4,5,8,'#303d38'); rect(x-7,y-8,4,6,'#303d38');
            rect(x+2,y+7,3,4,'#303d38'); rect(x+17,y+6,3,4,'#303d38');
        }
        function trolley(x,y) {
            rect(x,y,55,3,'#ccd4bd'); rect(x+3,y+4,3,20,'#ccd4bd');rect(x+48,y+4,3,20,'#ccd4bd');
            rect(x+2,y+18,51,3,'#becbb6');rect(x+4,y+22,7,5,'#2c3b38');rect(x+45,y+22,7,5,'#2c3b38');
            for(const offset of [4,28]) { rect(x+offset,y-8,19,7,'#4c6258');rect(x+offset+3,y-11,13,3,'#bdc9b2'); }
        }
        if(cam===0) {
            rect(28,21,96,68,'#465e56'); for(const x of [32,78]) rect(x,25,41,57,'#a4b7a9');
            rect(239,24,62,73,'#41594f');rect(244,29,52,65,'#91a397');
            rect(216,52,14,19,'#2a3d34');rect(219,55,8,5,on?'#c9ffc4':'#748c7a');
            rect(143,33,54,17,'#536c61');label('LOBBY',153,45);
            if(on) {
                const x=147+(t-2)*10;
                rect(x+4,53,12,14,'#c5b9a1');rect(x+2,51,15,5,'#404d45');rect(x,68,19,29,'#526e69');
                rect(x+1,97,6,17,'#374a43');rect(x+13,97,6,17,'#374a43');rect(x+15,72,17,4,'#b1b8a4');
                trolley(x+30,93);
            }
        } else if(cam===1) {
            for(const x of [30,298]) {rect(x,23,43,73,'#51685d');rect(x+5,28,33,64,'#758d7c');}
            rect(153,18,70,81,'#35483f');rect(159,24,on?12:57,70,'#a2b29f');
            label('SERVICE',164,15);
            if(on) {const x=108+(t-6)*21;trolley(x,90);poly([[x,107],[x-15,105],[x-25,111],[x-17,110],[x,113]],'#3d5149');}
        } else {
            rect(20,53,89,5,'#40594d');rect(50,25,20,26,'#a9b49b');rect(54,31,12,12,'#546a5b');
            rect(185,59,167,7,'#d2d2b7');rect(194,66,152,30,'#657c6c');rect(266,67,2,28,'#41594e');
            rect(207,32,27,26,'#40554c');rect(211,36,19,12,'#93a693');label('LUNCH',124,43);
            if(scarf) cat(80,43);
            if(on) {
                const x=112+(t-10)*13; trolley(x,93);
                if(scarf) {rect(x+1,90,8,23,'#434c48');for(const y of [94,101,108])rect(x+1,y,8,2,'#d2d5bc');}
                else cat(169+(t-10)*13,70-(t-10)*6);
            }
        }
        for(let y=1;y<158;y+=3) rect(0,y,384,1,'rgba(18,31,26,.10)');
        rect(0,136,384,22,'#26372f'); label('CAM 0'+(cam+1)+'  '+rooms[cam].toUpperCase(),9,151);label(clock(t),319,151);
    }
    return { rooms, windows, clock, observe, frame };
})();

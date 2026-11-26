var DepartmentShifts = (() => {
    const jobs = {
        edit: {
            department: 'Gaming & Entertainment', legacyTitle: 'YouTube Video Needs Editing',
            title: 'Remi Said “Cut That Part”', submitter: 'Remi Marway', priority: 'medium',
            description: 'yo can you clip the bell fight for my channel? keep the victory yell lol. cut the part where i say dodge left. and the part where i tell you to cut that part 😅',
            tool: 'Highlight editor', icon: 'movie-open-outline', host: 'EDIT-02', record: 'Remi’s highlight',
            approach: 'Trimmed the Bell Tower recording', reply: 'dude that cut from the last hit to me yelling is so good. uploading this one 🎮'
        },
        cameras: {
            department: 'Security & Compliance', legacyTitle: 'Pushing Cat Spotted on Security Camera',
            title: 'The Case of the Unbadged Tail', submitter: 'Security Office', priority: 'medium',
            description: 'The lunch delivery tripped our tailgating alarm. Follow the trolley across three feeds. Pin the badge swipe, the doorway crossing and whatever reached the break room. Pushing Cat has requested an impartial investigation.',
            tool: 'Camera review', icon: 'cctv', host: 'SEC-03', record: 'Lunch delivery incident report',
            approach: 'Filed the incident report with synchronized camera stills', reply: 'Three time stamps and an actual finding. The lunch crew thanks you for checking the tape.'
        },
        detail: {
            department: 'Fleet & Facilities', legacyTitle: "Mr. Snake-E's Denali Needs Detailing",
            title: 'Denali Detail Bay', submitter: 'Mr. Snake-E', priority: 'medium',
            description: 'Mud off the doors, paw prints off the hatch, cookie crumbs out of the back seat. Please save my Lake Denali bumper sticker. That thing has seniority over both of us.',
            tool: 'Detail bay', icon: 'car-wash', host: 'BAY-01', record: 'Denali service photos',
            approach: 'Detailed the Denali and logged the service photos', reply: 'I can see my tie in the paint. Sticker still crooked exactly the way I put it. Perfect.'
        }
    };
    const keys = Object.keys(jobs);
    const keyFor = department => keys.find(key => jobs[key].department === department);
    const identify = ticket => ticket && !ticket.isLLMGenerated && keys.find(key => jobs[key].legacyTitle === ticket.title || jobs[key].title === ticket.title);
    const folder = new URL(location.pathname.endsWith('/employee-portal.html') ? './shift-media/' :
        'assets/interwebs/snake-e-corp/shift-media/', document.baseURI).href;
    // A local blob lets the editor seek even on simple static servers without byte ranges.
    let recording;
    function loadRecording() {
        if (!recording) {
            recording = fetch(folder + 'remi-bell-tower.mp4?v=2').then(response => {
                if (!response.ok) throw new Error('Recording unavailable');
                return response.blob();
            }).then(blob => URL.createObjectURL(blob)).catch(error => { recording = null; throw error; });
            const pending = recording;
            window.browserPageCleanup?.push(() => {
                pending.then(url => URL.revokeObjectURL(url), () => {});
                recording = null;
            });
        }
        return recording;
    }
    const button = (id, label) => '<button type="button" class="ws-button" data-shift="' + id + '">' + label + '</button>';
    const get = (root, id) => root.querySelector('[data-shift="' + id + '"]');
    const press = (root, id, cb) => { get(root,id).onclick = cb; };
    const stamp = value => '0:' + Number(value).toFixed(2).padStart(5,'0');
    const views = ['Side panels','Rear hatch','Back seat'];
    const photos = ['side','hatch','cabin'];
    const toolNames = ['Hose','Sponge','Vacuum'];
    const flaws = [
        [[25,60],[46,65],[67,59]], [[39,56],[52,30],[63,63]], [[32,84],[48,71],[68,59]]
    ];
    function initial(key, count) {
        if (key === 'edit') return { time:0, first:0, last:17 };
        if (key === 'cameras') return { cam:0, time:0, pins:[null,null,null], finding:'', scarf:count%2===1 };
        return { side:0, tool:0, cleaned:[] };
    }

    function editor(root, s, {save, feedback, pass}, archived) {
        root.innerHTML = '<video class="shift-movie" playsinline preload="metadata" aria-label="Remi playing Bell Tower with captions"></video>' +
            '<div class="shift-time"><output></output><span data-bounds></span></div>' +
            (archived ? '' : '<label class="shift-slider">Source timeline<input type="range" min="0" max="17" step=".25"></label>') +
            '<div class="shift-tools">' + (archived ? '' : button('source','Play source') + button('in','Mark in') + button('out','Mark out')) +
            button('preview',archived ? 'Play highlight' : 'Preview cut') + '</div>' +
            (archived ? '' : button('export','Deliver highlight'));
        const video = root.querySelector('video');
        const slider = root.querySelector('input');
        const clock = root.querySelector('output');
        let stopAt = 17;
        let playing = '';
        function readout() {
            clock.textContent = stamp(video.currentTime);
            root.querySelector('[data-bounds]').textContent = 'Cut  ' + stamp(s.first) + ' – ' + stamp(s.last);
            if (slider) slider.value = video.currentTime;
        }
        function stop() {
            playing = '';
            video.pause();
            if (get(root,'source')) get(root,'source').textContent = 'Play source';
            get(root,'preview').textContent = archived ? 'Play highlight' : 'Preview cut';
        }
        function play(mode) {
            if (playing === mode) { stop(); return; }
            stop();
            if (mode === 'preview' && s.last <= s.first) { feedback('The out point needs to follow the in point.'); return; }
            if (mode === 'preview') video.currentTime = s.first;
            else if (video.currentTime >= 16.95) video.currentTime = 0;
            stopAt = mode === 'preview' ? s.last : 17;
            playing = mode;
            get(root,mode).textContent = 'Pause';
            video.play().catch(() => { stop(); feedback('Playback could not start. Press play to retry.'); });
        }
        const controls = root.querySelectorAll('button,input');
        controls.forEach(el => { el.disabled = true; });
        video.onloadedmetadata = () => {
            video.currentTime = archived ? s.first : s.time;
            controls.forEach(el => { el.disabled = false; });
            readout();
        };
        video.ontimeupdate = () => {
            if (playing && video.currentTime >= stopAt) { stop(); video.currentTime = stopAt; }
            readout();
        };
        video.onended = stop;
        loadRecording().then(url => { if (root.isConnected) video.src = url; }, () => {
            if (root.isConnected) feedback('The recording could not be loaded. Reopen the workstation to retry.');
        });
        readout();
        press(root,'preview',() => play('preview'));
        if (!archived) {
            press(root,'source',() => play('source'));
            slider.oninput = () => { stop(); video.currentTime = Number(slider.value); s.time = video.currentTime; readout(); };
            slider.onchange = save;
            for (const [id,field] of [['in','first'],['out','last']]) press(root,id,() => {
                stop(); s.time = video.currentTime; s[field] = Math.round(s.time * 4)/4; readout(); feedback(''); save();
            });
            press(root,'export',() => {
                stop();
                if (s.last <= s.first) return feedback('The out point comes before the in point.');
                if (s.first < 4.5) return feedback('The opening still has Remi giving directions. Trim past his correction.');
                if (s.first > 5.5) return feedback('The cut misses the entrance of the bell boss. Roll the in point back.');
                if (s.last < 12.75) return feedback('Keep the whole victory yell. Give Remi a beat after the bell falls.');
                if (s.last > 14.25) return feedback('Remi’s editing instructions made the cut. End after the cheer and before he starts talking again.');
                pass('Highlight delivered. The saved cut is ready to replay.');
            });
        }
    }

    const findings = {
        cat:'Pushing Cat followed the trolley.',
        scarf:'A trailing scarf triggered the alarm.',
        guest:'An unbadged visitor followed Rita.'
    };
    function cameras(root, s, {save, feedback, pass}, archived) {
        if (archived) {
            root.innerHTML = '<p class="shift-finding"></p>' + ShiftCameras.rooms.map(() => '<figure class="shift-still"><canvas width="384" height="158"></canvas><figcaption></figcaption></figure>').join('');
            root.querySelector('p').textContent = findings[s.finding];
            root.querySelectorAll('figure').forEach((fig,i) => {
                ShiftCameras.frame(fig.querySelector('canvas'),i,s.pins[i],s.scarf);
                fig.querySelector('figcaption').textContent = ShiftCameras.observe(i,s.pins[i],s.scarf);
            });
            return;
        }
        root.innerHTML = '<div class="shift-tools">' + ShiftCameras.rooms.map((name,i) => button('cam'+i,name)).join('') + '</div>' +
            '<canvas width="384" height="158" class="shift-feed" aria-label="Recorded camera frame"></canvas><p data-observation></p>' +
            '<label class="shift-slider">Shared timeline<input type="range" min="0" max="15" step="1"></label>' +
            button('pin','Pin this frame') + '<ol class="shift-pins"></ol><label class="ws-setting">Finding <select><option value="">Choose a finding</option>' +
            Object.entries(findings).map(([key,label]) => '<option value="'+key+'">'+label+'</option>').join('') + '</select></label>' + button('file','File report');
        const slider = root.querySelector('input'), select = root.querySelector('select');
        function draw() {
            ShiftCameras.frame(root.querySelector('canvas'),s.cam,s.time,s.scarf);
            root.querySelector('[data-observation]').textContent = ShiftCameras.observe(s.cam,s.time,s.scarf);
            slider.value=s.time; select.value=s.finding;
            ShiftCameras.rooms.forEach((name,i) => get(root,'cam'+i).setAttribute('aria-pressed',i===s.cam));
            root.querySelector('ol').innerHTML = ShiftCameras.rooms.map((name,i) => '<li>'+name+' · '+(s.pins[i] == null ? 'No frame pinned' : ShiftCameras.clock(s.pins[i]))+'</li>').join('');
        }
        ShiftCameras.rooms.forEach((name,i) => press(root,'cam'+i,() => {s.cam=i; draw(); save();}));
        slider.oninput=() => {s.time=Number(slider.value);draw();};
        slider.onchange=save;
        select.onchange=() => {s.finding=select.value; save();};
        press(root,'pin',() => {s.pins[s.cam]=s.time; draw(); save(); feedback('Frame attached to the report.');});
        press(root,'file',() => {
            const missing=ShiftCameras.windows.findIndex(([a,b],i) => s.pins[i]==null || s.pins[i]<a || s.pins[i]>b);
            if(missing>=0) return feedback(['Attach the frame showing who used the badge reader.','Attach the frame showing what held the service door.','The break-room still needs to show what came in with lunch.'][missing]);
            if(s.finding!==(s.scarf?'scarf':'cat')) return feedback('The finding needs to match the break-room footage. Check what trails the cart.');
            pass(s.scarf ? 'Report filed. Pushing Cat slept through the whole incident.' : 'Report filed. One cat escorted from catering. Zero cookies recovered.');
        });
        draw();
    }

    function vehicle(side, cleaned, interactive) {
        const dirt = ['mud','prints','crumbs'][side];
        const spots = flaws[side].map(([x,y],i) => {
            const id=side*3+i;
            if(cleaned.includes(id)) return '';
            const attr='style="left:'+x+'%;top:'+y+'%;background-image:url(&quot;'+folder+dirt+'.webp&quot;)"';
            return interactive ? '<button class="bay-spot" data-spot="'+id+'" aria-label="Clean '+dirt+' patch '+(i+1)+'" '+attr+'></button>' :
                '<span class="bay-spot" '+attr+'></span>';
        }).join('');
        const sticker=side===1 ? (interactive ? '<button data-shift="sticker" class="bay-sticker">LAKE DENALI</button>' : '<span class="bay-sticker">LAKE DENALI</span>') : '';
        return '<div class="bay-photo"><img draggable="false" alt="'+views[side]+' of the Denali" src="'+folder+photos[side]+'.webp">'+spots+sticker+'</div>';
    }
    function bay(root,s,{save,feedback,pass},archived) {
        let side=archived ? 0 : s.side;
        root.innerHTML='<div class="shift-tools">'+views.map((name,i)=>button('view'+i,name)).join('')+'</div><div class="bay-views"></div>' +
            (archived ? '' : '<div class="shift-tools">'+toolNames.map((name,i)=>button('tool'+i,name)).join('')+'</div><output class="bay-progress"></output>'+button('inspect','Finish inspection'));
        const stage=root.querySelector('.bay-views');
        function progress() {
            root.querySelector('output').textContent=s.cleaned.length+' / 9 patches cleared';
        }
        function draw() {
            views.forEach((name,i)=>get(root,'view'+i).setAttribute('aria-pressed',side===i));
            if(archived) {stage.innerHTML='<figure><figcaption>Before</figcaption>'+vehicle(side,[],false)+'</figure><figure><figcaption>After</figcaption>'+vehicle(side,s.cleaned,false)+'</figure>';return;}
            stage.innerHTML=vehicle(side,s.cleaned,true);
            toolNames.forEach((name,i)=>get(root,'tool'+i).setAttribute('aria-pressed',s.tool===i));
            progress();
        }
        views.forEach((name,i)=>press(root,'view'+i,()=>{side=i;if(!archived){s.side=i;save();}draw();}));
        if(!archived) {
            toolNames.forEach((name,i)=>press(root,'tool'+i,()=>{s.tool=i;draw();save();}));
            function clean(target) {
                if(target?.matches('[data-shift="sticker"]')) {feedback('Original Lake Denali sticker. Leave it right where it is.');return;}
                const spot=target?.closest('[data-spot]');
                if(!spot || !stage.contains(spot)) return;
                if(s.tool!==side) return feedback(['Dried road mud needs a rinse with the hose.','Use the sponge on the dusty paw prints.','The vacuum can reach the crumbs in the seat seams.'][side]);
                const id=Number(spot.dataset.spot);
                if(!s.cleaned.includes(id)) s.cleaned.push(id);
                spot.remove();progress();save();
                feedback(s.cleaned.length===9?'All clear. Ready for final inspection.':'');
            }
            stage.onpointerdown=e=>{if(e.button===0){stage.setPointerCapture(e.pointerId);clean(e.target);}};
            stage.onpointermove=e=>{if(stage.hasPointerCapture(e.pointerId))clean(document.elementFromPoint(e.clientX,e.clientY));};
            stage.onclick=e=>clean(e.target);
            press(root,'inspect',()=>{
                const i=views.findIndex((v,i)=>flaws[i].some((_,j)=>!s.cleaned.includes(i*3+j)));
                if(i>=0) return feedback('Still needs attention: '+views[i].toLowerCase()+'.');
                pass('Inspection signed. Before and after photos added to the service record.');
            });
        }
        draw();
    }
    const interfaces = {edit:editor, cameras, detail:bay};
    function mount(root,key,state,handlers,archived=false) {
        const job=jobs[key];
        root.innerHTML='<section class="ws-console"><header class="ws-bar"><strong>'+job.tool+'</strong><span>'+job.host+'</span></header><div class="ws-pane shift-pane"></div></section>';
        interfaces[key](root.querySelector('.shift-pane'),state,handlers,archived);
    }
    return {jobs,keyFor,identify,initial,mount};
})();

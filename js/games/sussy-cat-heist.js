// The second half of the mission book. All timers use the active game's clock.
class SussyCatHeist {
    static missions = [
        { name: 'The Great Sock Heist', route: ['living','laundry','bedroom'], prizes: ['sock'], time: 105, noise: 5,
          story: 'Somebody left one glorious striped sock by the hamper. It is considerably longer than Pushing Cat. Obviously it belongs under his bed.',
          hint: 'Find the striped sock in the laundry room. Grab it with E, then choose Bedroom.' },
        { name: 'Vacuum on Patrol', route: ['living','laundry','bedroom'], prizes: ['sock'], vacuum: true, time: 85, noise: 6,
          story: 'The sock is back in the wash. So is the robot vacuum. Watch its sweep or take the long way around the edge of the floor.',
          hint: 'The vacuum sweeps across the laundry. A bump makes you drop the sock!' },
        { name: 'Unauthorized Tech Support', route: ['den','laundry','bedroom'], prizes: ['disk','sock'], vacuum: true, time: 105, noise: 6,
          story: 'A floppy disk is sitting just out of reach. Swipe the office chair into place, then pounce onto the desk. How loudly you get down is up to you.',
          hint: 'Go to the office chair and press E to swipe it toward the desk.' },
        { name: 'Wet Paw Prints', route: ['bathroom','den','bedroom'], prizes: ['duck','disk'], wet: true, time: 95, noise: 7,
          story: 'The sink has sprung a leak and the bath duck is stranded. Skirt the puddle or dry your wet paws on the bath mat before you leave tracks.',
          hint: 'Rescue the bath duck and fetch the disk. The striped bath mat dries wet paws.' },
        { name: 'They Forgot Their Keys!', route: ['bedroom','laundry','bathroom','living'], prizes: ['sock','duck'], wet: true, vacuum: true, family: true, time: 100, noise: 7,
          story: 'Keys in the lock! Watch which room the family is about to check. Slip away before the slippers arrive, or scoot under the bed if they check the bedroom.',
          hint: 'Watch for a room name and a countdown when you hear the keys. Finish both deliveries.' },
        { name: 'The Midnight Heist', route: ['bedroom','laundry','den','bathroom','kitchen','living'], prizes: ['sock','disk','duck'], wet: true, vacuum: true, family: true, midnight: true, time: 120, noise: 8,
          story: 'One sock. One floppy disk. One extremely squeaky duck. Pick your route through all six rooms while the vacuum roams and the family makes its rounds.',
          hint: 'Stash all three prizes in any order and collect the little keepsakes. The family checks more often tonight.' }
    ];

    constructor(game, mission) {
        this.game = game;
        this.mission = mission;
        const origins = {
            sock: { name: 'Striped sock', room: 'laundry', x: .32, y: .78 },
            disk: { name: 'Floppy disk', room: 'den', x: .61, y: .37 },
            duck: { name: 'Bath duck', room: 'bathroom', x: .85, y: .75 }
        };
        this.prizes = mission.prizes.map(key => ({key, ...origins[key]}));
        this.diskOnDesk = mission.prizes.includes('disk');
        this.chairX = .25;
        this.nextCheck = mission.midnight ? 8 : 12;
        this.bumpAfter = this.trackDistance = 0;
    }

    roomLeft(room) {
        return this.prizes.filter(p => !p.stashed && (p === this.carry ? room === 'bedroom' : p.room === room)).length;
    }

    sprite(key, name, x, y, kind = '') {
        const el = document.createElement('img');
        el.className = 'sc-prop sc-' + key;
        el.src = this.game.art + 'heist-' + key + '.webp';
        el.alt = name;
        el.title = name;
        el.draggable = false;
        if (kind) el.dataset.prop = kind;
        this.place(el, x, y);
        this.layer.append(el);
        return el;
    }

    place(el, x, y) {
        el.style.left = x*100+'%';
        el.style.top = y*100+'%';
    }

    renderRoom() {
        const g = this.game;
        const room = g.room.key;
        this.layer = g.world.querySelector('.sc-props');
        this.layer.replaceChildren();
        this.exitTo = this.autoUse = null;
        this.onDesk = false;
        this.vacuum = this.slippers = null;
        this.actionButton = g.root.querySelector('[data-action="interact"]');
        this.notice = g.root.querySelector('.sc-alert');
        this.lastAction = null;
        if (room === 'laundry') g.x = .93;
        this.trailOrigin = {x:g.x,y:g.y};
        if (room === 'bathroom' && this.mission.wet) {
            this.layer.innerHTML = '<div class="sc-puddle" title="Leaky sink"></div><div class="sc-bath-mat" title="Dry your paws here"></div>';
        }
        if (room === 'den') {
            this.chair = this.sprite('chair','Rolling office chair',this.chairX,.73,'chair');
            if (this.keyboardTyped) this.wakeMonitor();
        }
        for (const prize of this.prizes) {
            if (prize.stashed && room === 'bedroom') {
                const el = this.sprite(prize.key, prize.name + ' in the stash', .052 + this.prizes.indexOf(prize)*.035, .525);
                el.classList.add('sc-stashed');
            } else if (!prize.stashed && prize !== this.carry && prize.room === room) {
                this.sprite(prize.key,prize.name,prize.x,prize.y,prize.key);
            }
        }
        if (room === 'laundry' && this.mission.vacuum) this.vacuum = this.sprite('vacuum','Patrolling vacuum',.56,.80);
        g.cat.classList.remove('sc-on-desk');
        this.drawCarry();
        this.updateLedger();
        this.showCheck();
        this.updateAction();
    }

    roomHint() {
        const room = this.game.room.key;
        if (room === 'den' && this.diskOnDesk) return 'That disk is on the desk. Walk to the purple chair and swipe it (E).';
        if (room === 'laundry') return this.mission.vacuum ? 'Wait for the vacuum, or carry the sock along the clear bottom edge.' : 'Click the striped sock or walk up and press E to grab it.';
        if (room === 'bathroom') return 'The puddle leaves tracks. The striped mat by the door dries your paws.';
        return '';
    }

    updateLedger() {
        const el = this.game.root.querySelector('.sc-prizes');
        el.replaceChildren();
        for (const p of this.prizes) {
            const entry = document.createElement('span');
            const icon = document.createElement('img');
            icon.src = this.game.art + 'heist-' + p.key + '.webp';
            icon.alt = '';
            const status = p.stashed ? 'stashed' : p === this.carry ? 'carrying' : this.game.rooms.find(r => r.key === p.room).name;
            entry.className = p.stashed ? 'sc-delivered' : '';
            entry.title = p.name + ' · ' + status;
            entry.append(icon, (p.stashed ? '✓ ' : '') + p.name);
            if (p === this.carry) entry.classList.add('sc-in-paws');
            el.append(entry);
        }
    }

    drawCarry() {
        const cat = this.game.cat;
        cat.replaceChildren();
        if (!this.carry) return;
        const img = document.createElement('img');
        img.className = 'sc-in-mouth';
        img.alt = this.carry.name;
        img.src = this.game.art + 'heist-' + this.carry.key + '.webp';
        cat.append(img);
    }

    // While hauling a prize the player walks to the exit. Manual movement cancels the route.
    walkToExit(index) {
        const g = this.game;
        if (this.onDesk) { g.say('Get down from the desk first. Use E for the chair, or click the keyboard shortcut.'); return; }
        this.autoUse = null;
        this.exitTo = index;
        g.target = {x:g.room.key === 'laundry' ? .93 : .065, y:.84};
        if (g.room.key === 'laundry' && this.mission.vacuum && g.y > .88) g.target.y = g.y;
        g.say('Carrying ' + this.carry.name.toLowerCase() + ' to the door. Move or click the floor to change course.');
        g.root.focus();
    }

    cancelTravel() {
        this.exitTo = this.autoUse = null;
    }

    near(x, y) {
        const g = this.game;
        return Math.hypot((x-g.x)*g.size.w,(y-g.y)*g.size.h) < Math.min(g.size.w*.098,g.size.h*.205);
    }

    available() {
        const g = this.game;
        if (g.hiding || g.lairMotion) return '';
        if (this.onDesk) return 'climb';
        if (this.carry) return g.room.key === 'bedroom' && this.near(.15,.625) ? 'stash' : 'drop';
        if (g.room.key === 'den' && this.diskOnDesk && this.near(this.chairX,.73)) return this.chairReady ? 'pounce' : 'swipe';
        return this.prizes.find(p => !p.stashed && p.room === g.room.key && !(p.key === 'disk' && this.diskOnDesk) && this.near(p.x,p.y))?.key || '';
    }

    updateAction() {
        const action = this.available();
        if (action === this.lastAction) return;
        this.lastAction = action;
        const labels = {climb:'Climb down', stash:'Stash', drop:'Drop', swipe:'Paw Swipe', pounce:'Pounce', sock:'Grab sock', disk:'Grab disk', duck:'Grab duck'};
        this.actionButton.textContent = labels[action] || 'Grab';
        this.actionButton.disabled = !action;
    }

    pointAt(target) {
        const g = this.game;
        if (this.onDesk) {
            this.descend(target.closest('[data-prop="keyboard"]') !== null);
            return true;
        }
        const key = target.closest('[data-prop]')?.dataset.prop;
        if (!key || this.carry) return false;
        const chair = key === 'chair' || (key === 'disk' && this.diskOnDesk);
        const prize = this.prizes.find(p => p.key === key);
        if (!chair && !prize) return false;
        if (chair && !this.diskOnDesk) return false;
        g.target = chair ? {x:this.chairX,y:.73} : {x:prize.x,y:prize.y};
        this.autoUse = chair ? 'chair' : key;
        return true;
    }

    act() {
        const g = this.game;
        const action = this.available();
        if (!action) return;
        this.cancelTravel();
        g.target = null;
        if (action === 'stash') { g.hide(); return; }
        if (action === 'drop') { this.drop(); return; }
        if (action === 'climb') { this.descend(false); return; }
        if (action === 'swipe') {
            this.chairReady = true;
            this.chairX = .60;
            this.place(this.chair,this.chairX,.73);
            g.say('The chair rolls under the disk! Follow it and pounce (E).');
        } else if (action === 'pounce') {
            this.onDesk = true;
            this.diskOnDesk = false;
            g.x = .61; g.y = .375; g.facing = 'left';
            g.cat.classList.add('sc-on-desk');
            g.drawCat(false);
            this.pickPrize('disk');
            const key = document.createElement('button');
            key.className = 'sc-keyboard';
            key.dataset.prop = 'keyboard';
            key.textContent = 'Keyboard shortcut';
            this.layer.append(key);
            g.say('Disk secured! Climb down by chair (E), or click the keyboard for a noisy shortcut.');
        } else this.pickPrize(action);
        this.updateAction();
    }

    descend(keyboard) {
        const g = this.game;
        this.onDesk = false;
        g.cat.classList.remove('sc-on-desk');
        this.layer.querySelector('.sc-keyboard')?.remove();
        g.x = keyboard ? .21 : this.chairX;
        g.y = .76;
        g.drawCat(false);
        if (keyboard) {
            this.keyboardTyped = true;
            this.wakeMonitor();
            g.setSuspicion(g.suspicion+16);
        }
        g.say(keyboard ? 'wwwwwwww — document saved. +16 suspicion!' : 'Four soft paws on the carpet. Take the disk to the bedroom.');
        this.updateAction();
    }

    wakeMonitor() {
        const screen = document.createElement('span');
        screen.className = 'sc-cat-document';
        screen.textContent = 'wwwwwwww';
        this.layer.append(screen);
    }

    pickPrize(key) {
        const g = this.game;
        this.carry = this.prizes.find(p => p.key === key);
        this.layer.querySelector('[data-prop="'+key+'"]')?.remove();
        this.drawCarry();
        this.updateLedger();
        g.updateRoute();
        g.refreshTools();
        g.say('Got the ' + this.carry.name.toLowerCase() + '! Choose Bedroom, then Hide to stash it.');
    }

    drop() {
        const g = this.game;
        const p = this.carry;
        this.carry = null;
        Object.assign(p,{room:g.room.key, x:g.x, y:g.y});
        this.sprite(p.key,p.name,p.x,p.y,p.key);
        this.drawCarry();
        this.updateLedger();
        g.updateRoute();
        g.refreshTools();
        this.updateAction();
        g.say(p.name+' dropped. You can come back for it.');
    }

    stash() {
        if (!this.carry) return;
        const g = this.game, p = this.carry;
        p.stashed = true;
        this.carry = null;
        this.sprite(p.key,p.name+' in the stash',.052+this.prizes.indexOf(p)*.035,.525).classList.add('sc-stashed');
        g.count++;
        g.score += 35;
        this.drawCarry();
        this.updateLedger();
        g.updateScore();
        g.updateRoute();
        g.say(p.name + ' safely under the bed! +35 points.');
        if (g.count === g.goal) g.finish('win');
    }

    tick(moving) {
        const g = this.game;
        if (this.vacuum) this.sweep();
        if (this.mission.wet) this.wetPaws(moving);
        if (this.mission.family) this.checkFamily();
        if (this.exitTo != null && !g.target) { g.enterRoom(this.exitTo); return; }
        if (this.autoUse) {
            const action = this.available();
            if (action === this.autoUse || (this.autoUse === 'chair' && (action === 'swipe' || action === 'pounce'))) this.act();
        }
        this.updateAction();
    }

    sweep() {
        const g = this.game;
        const x = .52+.35*Math.sin(g.elapsed*(this.mission.midnight ? 1.18 : .85));
        this.vacuum.style.left = x*100+'%';
        if (g.elapsed < this.bumpAfter || Math.abs(g.x-x) > .07 || Math.abs(g.y-.8) > .066) return;
        this.bumpAfter = g.elapsed+2.8;
        this.cancelTravel();
        g.target = null;
        if (this.carry) this.drop();
        g.setSuspicion(g.suspicion+15);
        g.say('Bump! The vacuum rattled. +15 suspicion. Try the clear edge.');
    }

    wetPaws(moving) {
        const g = this.game;
        if (g.room.key === 'bathroom') {
            if (((g.x-.57)/.17)**2 + ((g.y-.76)/.092)**2 < 1 && !this.wet) {
                this.wet = true;
                g.say('Splish. Each wet paw print adds suspicion until you reach the striped mat.');
            }
            if (this.wet && Math.abs(g.x-.22)<.09 && Math.abs(g.y-.80)<.085) {
                this.wet = false;
                this.trackDistance = 0;
                g.say('Dry paws! The bath mat has disposed of the evidence.');
            }
        }
        if (moving && this.wet) {
            this.trackDistance += Math.hypot(g.x-this.trailOrigin.x,(g.y-this.trailOrigin.y)*g.size.h/g.size.w);
            if (this.trackDistance > .06) {
                this.trackDistance = 0;
                g.setSuspicion(g.suspicion+2);
                const print = document.createElement('span');
                print.className = 'sc-print';
                print.innerHTML = g.icon('paw');
                this.place(print,g.x,g.y);
                this.layer.append(print);
                print.addEventListener('animationend', () => print.remove(), {once:true});
            }
        }
        this.trailOrigin.x = g.x;
        this.trailOrigin.y = g.y;
    }

    showCheck() {
        const g = this.game;
        const imminent = !!this.checkRoom;
        const near = this.checkRoom === g.room;
        const seconds = Math.max(0,Math.ceil(this.nextCheck-g.elapsed));
        const message = !imminent ? '' : (this.checking ? 'Slippers in ' : 'Keys! ') + this.checkRoom.name + (this.checking ? '' : ' · '+seconds+'s');
        if (this.notice.textContent !== message) this.notice.textContent = message;
        g.world.classList.toggle('sc-door-shadow', near);
        if (near && this.checking && !this.slippers) this.slippers = this.sprite('slippers','Family checking the room',.33,.60);
        if ((!near || !this.checking) && this.slippers) { this.slippers.remove(); this.slippers = null; }
    }

    checkFamily() {
        const g = this.game;
        if (g.elapsed >= this.nextCheck) {
            if (!this.checkRoom) {
                this.checkRoom = g.room;
                this.nextCheck = g.elapsed+(this.mission.midnight ? 3.5 : 5);
                if (g.musicEnabled) {
                    this.keysSound ??= new Audio('./assets/games/sussycat/keys-at-door.wav');
                    this.keysSound.volume = .38;
                    this.keysSound.currentTime = 0;
                    this.keysSound.play().catch(() => {});
                }
            } else if (!this.checking) {
                this.checking = true;
                this.nextCheck = g.elapsed+2.5;
            } else {
                this.checkRoom = null;
                this.checking = this.spotted = false;
                this.nextCheck = g.elapsed+(this.mission.midnight ? 7 : 10);
            }
        }
        if (this.checking && !this.spotted && this.checkRoom === g.room && !g.hiding) {
            this.spotted = true;
            g.setSuspicion(g.suspicion+34);
            g.say('Two slippers stopped right in front of you. +34 suspicion!');
        }
        if (this.checkRoom || this.notice.textContent) this.showCheck();
    }
}


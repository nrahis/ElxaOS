class ElxaTestLabProps {
    static names = {
        duck:'Rubber duck', crt:'CRT monitor', glass:'Glass tabletop', support:'Desk leg', shard:'Glass shard',
        fan:'Desk fan', ball:'Bowling ball', pad:'Spring pad', wagon:'Little red wagon', tape:'Duct tape roll',
        box:'Cardboard box'
    };

    static starter = [
        {type:'support',x:285,y:319}, {type:'support',x:526,y:319}, {type:'glass',x:405,y:257},
        {type:'crt',x:369,y:100}, {type:'duck',x:482,y:234}
    ];

    static create(type,x,y) {
        const { Bodies, Body, Vector } = Matter;
        switch (type) {
            case 'box':
                return Bodies.rectangle(x,y,72,48,{label:type,density:.0012,friction:.82,frictionStatic:1.5});
            case 'ball':
                return Bodies.circle(x,y,19,{label:type,density:.021,friction:.38,frictionAir:.0015,restitution:.16,plugin:{impactMaterial:'plastic'}},40);
            case 'tape':
                return Bodies.circle(x,y,14,{label:type,density:.003,friction:.46,plugin:{impactMaterial:'plastic'}});
            case 'fan': {
                const fan = Body.create({label:type,parts:[
                    Bodies.rectangle(x,y+16,43,8),Bodies.rectangle(x,y+7,8,16),Bodies.circle(x,y-9,19)
                ], friction:.75,plugin:{impactMaterial:'metal'}});
                Body.setCentre(fan,{x,y});
                Body.setMass(fan,5);
                fan.on = true;
                fan.aim = 0;
                fan.phase = 0;
                return fan;
            }
            case 'pad': {
                const pad = Bodies.rectangle(x,y,84,28,{label:type,density:.006,friction:.8,plugin:{impactMaterial:'metal'}});
                pad.compression = 0;
                pad.impactCompression = 0;
                pad.load = 0;
                return pad;
            }
            case 'wagon': {
                const group = Body.nextGroup(true);
                const wagon = Body.create({label:type,parts:[
                    Bodies.rectangle(x,y+3,110,7),
                    Bodies.rectangle(x-52,y-5,6,21),Bodies.rectangle(x+52,y-5,6,21)
                ],collisionFilter:{group},friction:.7,plugin:{impactMaterial:'metal'}});
                Body.setCentre(wagon,{x,y});
                Body.setMass(wagon,4);
                wagon.wheels = [-36,36].map(offset => {
                    const wheel = Bodies.circle(x+offset,y+13,9,{label:'wheel',collisionFilter:{group},density:.006,
                        friction:.85,frictionAir:.001});
                    wheel.plugin.wagon = wagon;
                    wheel.axleX = offset;
                    return wheel;
                });
                wagon.axles = wagon.wheels.map(wheel => Matter.Constraint.create({
                    bodyA:wagon,pointA:{x:wheel.axleX,y:13},bodyB:wheel,length:0,stiffness:1
                }));
                wagon.lostWheels = 0;
                return wagon;
            }
            case 'duck': {
                const duck = Bodies.fromVertices(x,y,[
                    {x:-21,y:-2},{x:1,y:-19},{x:12,y:-19},{x:20,y:-8},{x:16,y:10},{x:5,y:16},{x:-11,y:14}
                ],{label:type,density:.00065,restitution:.56,friction:.36});
                duck.outline = duck.vertices.map(v => Vector.sub(v,duck.position));
                duck.air = 1;
                duck.squash = 0;
                duck.punctureSide = 0;
                return duck;
            }
            case 'support': {
                const parts = ElxaTestLabSession.legSections.map(s => Bodies.rectangle(x,y+s.y,s.width,s.height,{label:s.label}));
                const leg = Body.create({label:type,parts,friction:.95,frictionStatic:1.5,plugin:{impactMaterial:'metal'}});
                Body.setCentre(leg,{x,y});
                Body.setMass(leg,20);
                return leg;
            }
            case 'crt':
                return Bodies.rectangle(x,y,96,72,{label:type,chamfer:{radius:6},density:.004,friction:.65,plugin:{impactMaterial:'plastic'}});
            case 'glass':
                return Bodies.rectangle(x,y,298,14,{label:type,density:.0015,friction:.55,plugin:{impactMaterial:'glass'}});
            case 'shard':
                return this.shard(x,y,[{x:-21,y:4},{x:8,y:-8},{x:19,y:4}]);
        }
    }

    static shard(x,y,points,color = '#83d9d4') {
        const shard = Matter.Bodies.fromVertices(x,y,points,{
            label:'shard',density:.0015,friction:.6,render:{fillStyle:color},plugin:{impactMaterial:'glass'}
        });
        shard.cutEnds = {left:shard.bounds.min.x-x,right:shard.bounds.max.x-x};
        return shard;
    }

    static bounds(body) {
        if (!body.wheels) return body.bounds;
        const boxes=[body.bounds,...body.wheels.map(w=>w.bounds)];
        return {
            min:{x:Math.min(...boxes.map(b=>b.min.x)),y:Math.min(...boxes.map(b=>b.min.y))},
            max:{x:Math.max(...boxes.map(b=>b.max.x)),y:Math.max(...boxes.map(b=>b.max.y))}
        };
    }
}

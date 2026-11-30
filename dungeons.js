"use strict";
/*
 * Zelda JS — nine explorable, independent dungeon arcs.
 * Uses the original maps, existing combat, sprites and GameObject model.
 * This is an original compact interpretation, not a 1:1 remake of NES layouts.
 */
const DungeonSystem = (() => {
    const initialMapCount = maps.length;
    if (initialMapCount !== 130) throw Error("Expected the original 130 Zelda maps");

    const themes = [
        ["Aigle", "Aquamentus", 4], ["Lune", "Dodongo", 5],
        ["Manji", "Manhandla", 6], ["Serpent", "Gleeok", 7],
        ["Lezard", "Digdogger", 8], ["Dragon", "Gohma", 9],
        ["Demon", "Patra", 10], ["Lion", "Gleeok sombre", 11],
        ["Montagne de la Mort", "Ganon", 14]
    ];
    // The first eight use the former accessible quest-screen locations.
    // Ninth is a separate final dungeon, requiring eight boss rewards.
    const sites = [
        [119, 9, 8], [103, 9, 8], [118, 9, 9],
        [120, 9, 8], [102, 9, 8], [104, 9, 8],
        [117, 8, 8], [121, 10, 8], [105, 9, 8]
    ];
    const dungeons = [];
    const roomByMap = Object.create(null);
    let states = [];

    const fresh = () => ({
        keyCollected: false, gateOpened: false, switchOn: false,
        treasureCollected: false, bossDefeated: false, rewardClaimed: false
    });

    function portal(x, y, target, spawnX, spawnY, meta = {}) {
        const p = new GameObject();
        Object.assign(p, {
            x, y, width: 16, height: 16, isPortal: true,
            newMap: target, newLinkX: spawnX, newLinkY: spawnY
        }, meta);
        return p;
    }

    function marker(x, y, type, dungeonId) {
        const item = new GameObject();
        Object.assign(item, {
            x, y, width: 12, height: 13, dungeonId,
            isDungeonKey: type === "key",
            isDungeonTreasure: type === "treasure",
            isDungeonSwitch: type === "switch",
            isDungeonRelic: type === "final"
        });
        return item;
    }

    function enemy(x, y, dungeonId, boss) {
        const e = new GameObject();
        Object.assign(e, {
            x, y, width: boss ? 20 : 16, height: boss ? 20 : 16,
            isEnemy: true, enemyType: dungeonId % 2 === 0 ? 1 : 3,
            health: boss ? themes[dungeonId][2] : (2 + Math.floor(dungeonId / 3)),
            speed: boss ? 3 : 5, enemyPath: [], nextX: x, nextY: y,
            dungeonId, isDungeonBoss: boss, bossMaxHealth: themes[dungeonId][2]
        });
        return e;
    }

    function roomTiles(dungeonId, room) {
        const tile = Array.from({length: 15}, (_, r) =>
            Array.from({length: 16}, (_, col) =>
                r < 4 ? 22 : ((r >= 5 && r <= 13 && col >= 2 && col <= 13) ? 28 : 55)
            )
        );
        // Individual room patterns: wall alcoves are decorative, but the
        // central north/south route remains open from entrance to boss.
        for (let r = 6; r <= 12; r++) {
            for (let col = 3; col <= 12; col++) {
                const variation = (dungeonId * 5 + room * 7) % 5;
                if ((r === 7 || r === 11) &&
                    (col === 4 + variation % 2 || col === 11 - variation % 2) &&
                    room !== 0 && room !== 5) {
                    tile[r][col] = 55;
                }
            }
        }
        // Path around props and both exit portals is always traversable.
        for (let r = 5; r <= 13; r++) {
            for (let col = 6; col <= 9; col++) tile[r][col] = 28;
        }
        for (const [r,col] of [[10,5],[10,11],[9,10]]) tile[r][col] = 28;
        return tile;
    }

    function reachableEntrance(site) {
        const [mapId, preferredRow, preferredCol] = site;
        const bundle = maps[mapId];
        const free = (r, col) => bundle.map[r]?.[col] === 2 &&
            !bundle.gameobjects.some(o => o.isPortal &&
                Math.abs(o.x - col * 16) < 20 && Math.abs(o.y - r * 16) < 20);
        if (free(preferredRow, preferredCol)) return [preferredRow, preferredCol];
        const found = [];
        for (let r = 7; r <= 12; r++) {
            for (let col = 3; col <= 12; col++) {
                if (free(r,col)) found.push([r,col]);
            }
        }
        if (!found.length) throw Error("No walkable dungeon entrance on map " + mapId);
        found.sort((a,b) =>
            (Math.abs(a[0]-preferredRow) + Math.abs(a[1]-preferredCol)) -
            (Math.abs(b[0]-preferredRow) + Math.abs(b[1]-preferredCol)));
        return found[0];
    }

    themes.forEach(([name, boss], dungeonId) => {
        const site = sites[dungeonId];
        const [row, col] = reachableEntrance(site);
        const first = maps.length;
        const floorIds = [];
        for (let room = 0; room < 6; room++) {
            const id = maps.length;
            const objects = [];
            // A room has a return portal south and an onward portal north.
            objects.push(portal(112, 208,
                room === 0 ? site[0] : id - 1,
                room === 0 ? col * 16 : 112,
                room === 0 ? row * 16 + 21 : 124,
                {dungeonId, dungeonExit: room === 0}));
            if (room < 5) {
                objects.push(portal(112, 96, id + 1, 112, 176, {
                    dungeonId,
                    dungeonLocked: room === 3,
                    dungeonNeedsSwitch: room === 4,
                    dungeonNeedsClear: room === 1
                }));
            }
            if (room === 1) {
                objects.push(enemy(75, 155, dungeonId, false));
                objects.push(enemy(169, 167, dungeonId, false));
            }
            if (room === 2) {
                objects.push(marker(175, 157, "key", dungeonId));
                objects.push(enemy(77, 161, dungeonId, false));
            }
            if (room === 3) {
                objects.push(enemy(175, 146, dungeonId, false));
            }
            if (room === 4) {
                objects.push(marker(168, 161, "switch", dungeonId));
                objects.push(marker(84, 161, "treasure", dungeonId));
            }
            if (room === 5) {
                objects.push(enemy(112, 131, dungeonId, true));
            }
            maps.push(new MapBundle(roomTiles(dungeonId, room), objects));
            roomByMap[id] = {dungeonId, room};
            floorIds.push(id);
        }
        const entry = portal(col * 16, row * 16, first, 112, 176, {
            dungeonId, dungeonEntrance: true
        });
        maps[site[0]].gameobjects.push(entry);
        dungeons.push({
            id: dungeonId, number: dungeonId + 1,
            name, boss, entranceMap: site[0], entryRow: row, entryCol: col,
            entrance: entry, rooms: floorIds
        });
    });
    states = dungeons.map(fresh);

    function roomInfo(mapId) {
        return roomByMap[mapId] || null;
    }

    function tryPortal(portalObj, objects, keyCount, fragmentCount, hasSword) {
        if (!portalObj.isPortal || portalObj.dungeonId === undefined) return {ok:true};
        const idx = portalObj.dungeonId;
        const state = states[idx];
        if (portalObj.dungeonEntrance && !hasSword) {
            return {ok:false, message:"Trouve l'epee avant d'entrer dans un donjon."};
        }
        if (portalObj.dungeonEntrance && idx === 8 && fragmentCount < 8) {
            return {ok:false, message:"Il faut les huit fragments pour affronter Ganon !"};
        }
        if (portalObj.dungeonNeedsClear && objects.some(o => o.isEnemy && o.health > 0)) {
            return {ok:false, message:"Elimine les ennemis pour ouvrir le passage."};
        }
        if (portalObj.dungeonLocked && !state.gateOpened) {
            if (!state.keyCollected || keyCount <= 0) {
                return {ok:false, message:"Il manque la cle du donjon."};
            }
            state.gateOpened = true;
            return {ok:true, spentKey:true, message:"Porte ouverte !"};
        }
        if (portalObj.dungeonNeedsSwitch && !state.switchOn) {
            return {ok:false, message:"Cherche l'interrupteur de cette salle."};
        }
        return {ok:true};
    }

    function pickup(object, objects) {
        if (object.dungeonId === undefined) return null;
        const st = states[object.dungeonId];
        if (object.isDungeonKey) {
            st.keyCollected = true;
            objects.splice(objects.indexOf(object), 1);
            return {message:"Cle du donjon obtenue !", key:1};
        }
        if (object.isDungeonSwitch) {
            if (!st.switchOn) {
                st.switchOn = true;
                return {message:"Interrupteur active : passage deverrouille.", switch:true};
            }
            return {message:"Interrupteur deja active.", switch:true};
        }
        if (object.isDungeonTreasure) {
            st.treasureCollected = true;
            objects.splice(objects.indexOf(object), 1);
            return {message:"Tresor du donjon !", bombs:2, rupees:10, heal:1};
        }
        if (object.isDungeonRelic) {
            st.rewardClaimed = true;
            objects.splice(objects.indexOf(object), 1);
            return {message:"Ganon vaincu ! La paix revient.", final:true};
        }
        return null;
    }

    function update(mapId, objects) {
        const room = roomInfo(mapId);
        if (!room || room.room !== 5) return null;
        const st = states[room.dungeonId];
        if (st.bossDefeated || objects.some(o => o.isDungeonBoss)) return null;
        st.bossDefeated = true;
        const reward = marker(112, 154, "final", room.dungeonId);
        if (room.dungeonId < 8) {
            reward.isDungeonRelic = false;
            reward.isTriforceFragment = true;
            reward.dungeonReward = true;
            reward.fragmentId = room.dungeonId;
        }
        objects.push(reward);
        return {message:room.dungeonId === 8 ? "Ganon vaincu ! Recupere la relique." :
            "Boss vaincu ! Recupere le fragment de Triforce."};
    }

    function fragmentClaimed(mapId) {
        const room = roomInfo(mapId);
        if (room && room.room === 5) states[room.dungeonId].rewardClaimed = true;
    }

    function draw(ctx, currentMap, currentObjects, animationCounter) {
        const room = roomInfo(currentMap);
        if (!room) {
            // Give dungeon entrances a visible world-map marker.
            for (const obj of currentObjects) {
                if (!obj.dungeonEntrance) continue;
                ctx.fillStyle = obj.dungeonId === 8 ? "#8e2d4b" : "#234d58";
                ctx.fillRect(obj.x - 2, obj.y - 2, 20, 19);
                ctx.fillStyle = "#ffe08e";
                ctx.font = "9px monospace";
                ctx.fillText(String(obj.dungeonId + 1), obj.x + 4, obj.y + 11);
            }
            return;
        }
        const d = dungeons[room.dungeonId];
        const st = states[room.dungeonId];
        // Room floor overlay only on open tiles; maintains the NES tile geometry.
        ctx.fillStyle = room.dungeonId === 8 ? "#2b2035" : "#202c3a";
        for (let r = 5; r <= 13; r++) for (let col = 2; col <= 13; col++) {
            if (maps[currentMap].map[r][col] !== 28) continue;
            ctx.fillRect(col*16+1, r*16+1, 14, 14);
        }
        ctx.fillStyle = "#dec08a";
        ctx.fillRect(0, 51, 256, 16);
        ctx.fillStyle = "#20212e";
        ctx.font = "bold 9px monospace";
        ctx.fillText("DONJON " + d.number + " " + d.name.toUpperCase(), 6, 62);
        ctx.fillText("SALLE " + (room.room + 1) + "/6", 179, 62);
        for (const obj of currentObjects) {
            if (obj.isPortal && obj.dungeonId !== undefined) {
                const locked = obj.dungeonLocked && !st.gateOpened;
                const switchLock = obj.dungeonNeedsSwitch && !st.switchOn;
                ctx.fillStyle = locked || switchLock ? "#b74b4b" : "#48aa99";
                ctx.fillRect(obj.x + 2, obj.y + 3, 12, 8);
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(obj.x + 5, obj.y + 5, 6, 3);
            }
            if (obj.isDungeonKey) {
                ctx.fillStyle = "#f8ce5b";
                ctx.fillRect(obj.x, obj.y+2, 11, 5);
                ctx.fillRect(obj.x+7, obj.y+6, 4, 8);
            }
            if (obj.isDungeonTreasure) {
                ctx.fillStyle = "#c28b4c";
                ctx.fillRect(obj.x, obj.y, 14, 12);
                ctx.fillStyle = "#f6d77e";
                ctx.fillRect(obj.x+2, obj.y+3, 10, 3);
            }
            if (obj.isDungeonSwitch) {
                ctx.fillStyle = st.switchOn ? "#37c889" : "#c7475d";
                ctx.fillRect(obj.x, obj.y, 12, 12);
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(obj.x+4, obj.y+4, 4, 4);
            }
            if (obj.isDungeonBoss) {
                ctx.fillStyle = "#a1204d";
                ctx.fillRect(obj.x-7, obj.y-12, 30, 5);
                ctx.fillStyle = "#ffb54e";
                ctx.fillRect(obj.x-6, obj.y-11,
                    28*Math.max(0,obj.health)/obj.bossMaxHealth, 3);
                ctx.fillStyle = "#fff";
                ctx.font = "8px monospace";
                ctx.fillText(d.boss.toUpperCase(), Math.max(4,obj.x-16), obj.y-17);
            }
            if (obj.isDungeonRelic) {
                const phase = 1 + Math.floor(Math.sin(animationCounter/7)*2);
                ctx.fillStyle = "#f8dc84";
                ctx.fillRect(obj.x+phase, obj.y, 13, 13);
            }
        }
    }

    return Object.freeze({
        dungeons, initialMapCount, roomInfo, tryPortal, pickup, update,
        fragmentClaimed, draw,
        state(id){ return states[id]; },
        snapshot(){ return states.map(s=>({...s})); },
        restore(saved){
            states = dungeons.map((_,i) =>
                saved && saved[i] ? Object.assign(fresh(), saved[i]) : fresh());
        },
        reset(){ states = dungeons.map(fresh); }
    });
})();

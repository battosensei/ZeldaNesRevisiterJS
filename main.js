let canvas = document.getElementById("myCanvas");
let ctx = canvas.getContext("2d");
document.addEventListener("keydown",keyDownHandler, false);
document.addEventListener("keyup",keyUpHandler,false);
ctx.imageSmoothingEnabled = false;
///potential ugly fix for firefox users....
//let nativeResWidth = 256;
//let nativeResHeight = 240;
//let scaleWidth = 3;
//let scaleHeight = 3;
//ctx.canvas.width  = scaleWidth * nativeResWidth;
//ctx.canvas.height = scaleHeight * nativeResHeight;
//ctx.scale(scaleWidth,scaleHeight);


let rightPressed = false;
let leftPressed = false;
let upPressed = false;
let downPressed = false;
let hasGameStarted = false;
let worldTiles = new Image();
worldTiles.src = "tiles-overworld.png";
let link1 = new Image();
link1.src = "link.png";
let enemies = new Image();
enemies.src = "enemies.png";
let chars1 = new Image();
chars1.src = "chars.png";
let chars2 = new Image();
chars2.src = "chars2.png";
let hud = new Image();
hud.src = "pausescreen.png";
let backgroundMusic = new Audio();
backgroundMusic.src = "./sounds/Overworld_edit.mp3";
backgroundMusic.loop = true;
let fps = 60;
let animationCounter = 0;
let currentAnimation = 0;
let animationSpeed = 10;
let lastButtonPressed = "up";
let linkY = 135;
let linkX = 116;
let linkHearts = 14;
let linkNeedsToBounce = false;
let currentLinkHearts = 14;
let blocks = [];
let gameObjects = [];
let gameMap = [];
//let maps = [];
let isAttacking = false;
let canAttackAgain = true;
let pathFound = [];
let hasRun = false;

let rupeeAmount = 0;
let linkBounceY = -1;
let linkBounceX = -1;
let linkIsInvincible = false;
let invincibleTime = 0;
let lastPickUpItem = 0;
let playPickUpItemAnimation = false;
let swordEquipped = 0;
let hasSword = false;
/// 0 -no sword, 1 - brown, .....
let inventoryItems = [null, null, null, null, null, null, null, null, null, null, null, null, null];
let bombNum = 2;
let keyNum = 5;
let cursorX = 127;
let cursorY = -152;
let BPressed = false;

let currentEquippedItem = -1;

gameObjects = maps[119].gameobjects;
gameMap = maps[119].map;


let currentMap = 119;
let lastMap = 119;
addMapGameObjects(gameMap, gameObjects);

// All Triforce rewards now come from the eight dungeon bosses. A ninth
// dungeon with Ganon unlocks after collecting them.
const questScreens = DungeonSystem.dungeons.slice(0, 8).map(d =>
    [d.entranceMap, d.entryRow, d.entryCol]);
const normalSaveKey = "zelda-js-save-v1";
const lylinkSaveKey = "zelda-js-lylink-save-v1";
let saveKey = normalSaveKey;
const originalWorldObjects = maps.map(bundle => JSON.parse(JSON.stringify(bundle.gameobjects)));
let gameOver = false;
let gameWon = false;
let fragmentCount = 0;
let saveNotice = 0;
let hintMessage = "";
let hintFrames = 0;

function showHint(message) {
    hintMessage = message;
    hintFrames = 90;
}

function saveGame() {
    if (!hasGameStarted || gameOver || gameWon) return false;
    try {
        localStorage.setItem(saveKey, JSON.stringify({
            version: 2, currentMap, lastMap, linkX, linkY, linkHearts,
            currentLinkHearts, rupeeAmount, hasSword, swordEquipped,
            inventoryItems, bombNum, keyNum, currentEquippedItem,
            lastButtonPressed, fragmentCount,
            dungeonStates: DungeonSystem.snapshot(),
            gameobjects: maps.map(bundle => bundle.gameobjects)
        }));
        saveNotice = 120;
        return true;
    } catch (error) {
        console.warn("Save unavailable", error);
        return false;
    }
}

function loadGame() {
    try {
        const raw = localStorage.getItem(saveKey);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (![1, 2].includes(data.version) || !Number.isInteger(data.currentMap) ||
            !maps[data.currentMap] || !Array.isArray(data.gameobjects) ||
            (data.gameobjects.length !== maps.length &&
             !(data.version === 1 && data.gameobjects.length === DungeonSystem.initialMapCount)))
            return false;
        for (let i = 0; i < data.gameobjects.length; i++) {
            if (!Array.isArray(data.gameobjects[i])) return false;
        }
        maps.forEach((bundle, i) => {
            bundle.gameobjects = (data.gameobjects[i] || originalWorldObjects[i])
                .map(object => Object.assign(new GameObject(), object))
                .filter(obj => i >= DungeonSystem.initialMapCount ||
                    !obj.isTriforceFragment);
        });
        // Old overworld-fragment saves keep items/health, but the dungeon
        // campaign starts fresh instead of granting unearned boss fragments.
        DungeonSystem.restore(data.version === 2 ? data.dungeonStates : null);
        currentMap = data.currentMap;
        lastMap = Number.isInteger(data.lastMap) && maps[data.lastMap]
            ? data.lastMap : currentMap;
        linkX = Math.max(-16, Math.min(256, Number(data.linkX) || 116));
        linkY = Math.max(48, Math.min(240, Number(data.linkY) || 135));
        linkHearts = Math.max(1, Math.min(14, Number(data.linkHearts) || 14));
        currentLinkHearts = Math.max(0.5, Math.min(linkHearts, Number(data.currentLinkHearts) || 14));
        rupeeAmount = Math.max(0, Math.min(999, Number(data.rupeeAmount) || 0));
        hasSword = Boolean(data.hasSword);
        fragmentCount = data.version === 2 ?
            Math.max(0, Math.min(8, Number(data.fragmentCount) || 0)) : 0;
        swordEquipped = hasSword ? 1 : 0;
        inventoryItems = Array.isArray(data.inventoryItems)
            ? data.inventoryItems.slice(0, 13) : Array(13).fill(null);
        bombNum = Math.max(0, Number(data.bombNum) || 0);
        keyNum = Math.max(0, Number(data.keyNum) || 0);
        currentEquippedItem = Number.isInteger(data.currentEquippedItem)
            ? data.currentEquippedItem : -1;
        lastButtonPressed = ["up","down","left","right"].includes(data.lastButtonPressed)
            ? data.lastButtonPressed : "up";
        gameMap = maps[currentMap].map;
        gameObjects = maps[currentMap].gameobjects;
        addMapGameObjects(gameMap, gameObjects);
        gameOver = false;
        gameWon = false;
        return true;
    } catch (error) {
        console.warn("Could not restore save", error);
        return false;
    }
}

function restartGame() {
    maps.forEach((bundle, i) => {
        bundle.gameobjects = originalWorldObjects[i].map(object =>
            Object.assign(new GameObject(), object));
    });
    DungeonSystem.reset();
    currentMap = lastMap = 119;
    gameMap = maps[currentMap].map;
    gameObjects = maps[currentMap].gameobjects;
    linkX = 116; linkY = 135;
    linkHearts = 14; currentLinkHearts = 14;
    rupeeAmount = 0; hasSword = false; swordEquipped = 0;
    fragmentCount = 0; gameWon = false;
    hintFrames = 0; hintMessage = "";
    inventoryItems = Array(13).fill(null);
    bombNum = 2; keyNum = 5; currentEquippedItem = -1;
    leftPressed = rightPressed = upPressed = downPressed = BPressed = false;
    isAttacking = false; canAttackAgain = true;
    linkIsInvincible = false; linkNeedsToBounce = false;
    playPickUpItemAnimation = false; invincibleTime = 0;
    needInventoryScreen = false; returnToGame = false; inventoryOffset = 0;
    currentAnimation = 0; animationCounter = 0;
    lastButtonPressed = "up";
    hasGameStarted = true; gameOver = false;
    addMapGameObjects(gameMap, gameObjects);
    try { localStorage.removeItem(saveKey); } catch (_) {}
    backgroundMusic.currentTime = 0;
    const playback = backgroundMusic.play();
    if (playback && playback.catch) playback.catch(() => {});
}

// A separate starter save: all available equipment and maximum hearts, with
// every dungeon, boss and Triforce fragment still untouched.
function startLylink() {
    saveKey = lylinkSaveKey;
    if (loadGame()) {
        hasGameStarted = true;
        showHint("Profil LYLINK charge - aventure a faire !");
        const playback = backgroundMusic.play();
        if (playback && playback.catch) playback.catch(() => {});
        return;
    }
    restartGame(); // Resets dungeon state and overworld quests.
    hasSword = true;
    swordEquipped = 1;
    linkHearts = 14;
    currentLinkHearts = 14;
    rupeeAmount = 999;
    bombNum = 9;
    keyNum = 9;
    currentEquippedItem = 3;
    inventoryItems = Array.from({length:13}, (_, index) => {
        const item = new GameObject();
        item.pickUpItemNum = index;
        return item;
    });
    fragmentCount = 0;
    gameWon = false;
    DungeonSystem.reset();
    showHint("LYLINK : equipement complet, 0 Triforce et 0 donjon !");
    saveGame();
}

let returnToGame = false;
let needInventoryScreen = false;
let inventoryOffset = 0;

function playSound(source) {
    const sound = new Audio(source);
    const playback = sound.play();
    if (playback && playback.catch) playback.catch(() => {});
}

function keyDownHandler(e) {
    const key = e.code || ({
        13:"Enter", 32:"Space", 37:"ArrowLeft", 38:"ArrowUp",
        39:"ArrowRight", 40:"ArrowDown", 66:"KeyB"
    }[e.keyCode]);
    if (["Enter","Space","ArrowLeft","ArrowRight","ArrowUp","ArrowDown",
         "KeyW","KeyA","KeyS","KeyD","KeyB","KeyJ","KeyK","Escape"].includes(key)) {
        if (e.preventDefault) e.preventDefault();
    }
    if (gameOver || gameWon) {
        if (key === "Enter" && !e.repeat) restartGame();
        return;
    }
    if (key === "Enter" && !e.repeat) {
        if (!hasGameStarted) {
            hasGameStarted = true;
            loadGame();
            const playback = backgroundMusic.play();
            if (playback && playback.catch) playback.catch(() => {});
        } else {
            if (!needInventoryScreen) {
                needInventoryScreen = true;
                returnToGame = false;
            } else {
                returnToGame = !returnToGame;
                canAttackAgain = true;
            }
        }
        return;
    }
    if (!hasGameStarted) {
        if (key === "KeyN") {
            saveKey = normalSaveKey;
            restartGame();
        }
        if (key === "KeyL") startLylink();
        return;
    }
    if (key === "F6") { saveGame(); return; }
    if (key === "F9") { loadGame(); return; }
    if (key === "ArrowLeft" || key === "KeyA") {
        leftPressed = true; lastButtonPressed = "left";
    } else if (key === "ArrowRight" || key === "KeyD") {
        rightPressed = true; lastButtonPressed = "right";
    } else if (key === "ArrowUp" || key === "KeyW") {
        upPressed = true; lastButtonPressed = "up";
    } else if (key === "ArrowDown" || key === "KeyS") {
        downPressed = true; lastButtonPressed = "down";
    }
    if (key === "KeyB" || key === "KeyK") {
        if (!needInventoryScreen && currentEquippedItem === 3 && !e.repeat) {
            const flameObject = new GameObject();
            flameObject.x = linkX;
            flameObject.y = linkY;
            flameObject.flame = true;
            flameObject.direction = lastButtonPressed;
            gameObjects.push(flameObject);
            playSound("./sounds/LOZ_Candle.wav");
        }
    }
    if ((key === "Space" || key === "KeyJ") && !e.repeat &&
        canAttackAgain && (hasSword || needInventoryScreen)) {
        isAttacking = true;
        currentAnimation = 0;
        animationCounter = 0;
        canAttackAgain = false;
        if (!needInventoryScreen) playSound("./sounds/LOZ_Sword_Slash.wav");
    }
}

function keyUpHandler(e) {
    const key = e.code || ({
        37:"ArrowLeft", 38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",66:"KeyB"
    }[e.keyCode]);
    if (key === "ArrowLeft" || key === "KeyA") leftPressed = false;
    if (key === "ArrowRight" || key === "KeyD") rightPressed = false;
    if (key === "ArrowUp" || key === "KeyW") upPressed = false;
    if (key === "ArrowDown" || key === "KeyS") downPressed = false;
    if (key === "KeyB" || key === "KeyK") BPressed = false;
}

function drawMap(level)
{
	for(let i = 0; i < level.length; i++)
	{
		for(let j = 0; j < level[i].length; j++)
		{
			ctx.drawImage(worldTiles, ((level[i][j]%18) * 17) + 1,
			(Math.floor(level[i][j]/18) * 17) + 1, 
			16, 16, j *16, i *16, 16, 16);
		}
	}
}

function drawLink()
{

	let speed = 2;
	animationCounter++;
	if(linkNeedsToBounce)
	{
		if(linkX != linkBounceX)
		{
			if(linkBounceX > linkX)
			{
				linkX += 2;
			}
			else if(linkBounceX < linkX)
			{
				linkX -= 2;
			}
		}
		else if(linkY != linkBounceY)
		{
			if(linkBounceY > linkY)
			{
				linkY += 2;
			}
			else if(linkBounceY < linkY)
			{
				linkY -= 2;
			}
		}
		else
		{
			linkNeedsToBounce = false;
			if(currentLinkHearts <= 0)
			{
				
			}
		}
		
		if(lastButtonPressed == "down")
		{
			ctx.drawImage(link1, 0, 60, 
			16, 16, linkX, linkY, 16, 16);
		}
		if(lastButtonPressed == "up")
		{
			ctx.drawImage(link1, 62, 60, 
			16, 16, linkX, linkY, 16, 16);
		}
		if(lastButtonPressed == "left")
		{
			ctx.drawImage(link1, 30, 60, 
			16, 16, linkX, linkY, 16, 16);
		}
		if(lastButtonPressed == "right")
		{
			ctx.drawImage(link1, 91, 60, 
			16, 16, linkX, linkY, 16, 16);
		}
		
	}
	else if(playPickUpItemAnimation)
	{
		animationCounter++;
		if(animationCounter < 90)
		{
			ctx.drawImage(link1, 1, 150, 
			16, 16, linkX, linkY, 16, 16);	
		}
		else
		{
			playPickUpItemAnimation = false;
		}

		switch(lastPickUpItem)
		{
			case 0:

				break;
			case 1:

				break;
			case 2:

				break;
			case 3:
				ctx.drawImage(link1, 393, 195, 8, 16, 
						linkX - 2, linkY - 14, 8, 16);
				break;
			case 4:

				break;
			case 5:

				break;	
			case 6:

				break;
			case 7:

				break;
			case 8:

				break;
			case 9:

				break;
			case 10:

				break;
			case 11:

				break;
			case 12:

				break;
			case 13:

				break;
			case 14:
				ctx.drawImage(hud, 555, 137, 8, 16, 
						linkX - 2, linkY - 14, 8, 16);
				break;
			case 15:
				ctx.drawImage(link1, 334, 197, 12, 12, 
					linkX - 2, linkY - 14, 12, 12);
				break;
			case 16:
				ctx.drawImage(link1, 364, 255, 8, 16, 
					linkX - 2, linkY - 14, 8, 16);
				break;
		}
	}
	else
	{
		if(BPressed && currentEquippedItem == 3)
		{
			animationCounter++;
			if(animationCounter > 10)
			{
				BPressed = false;
				gO = new GameObject();
				gO.x = linkX;
				gO.y = linkY;
				gO.flame = true;
				gO.direction = lastButtonPressed;
				gameObjects.push(gO);
			}
			if(lastButtonPressed == "down")
			{
				ctx.drawImage(link1, 0, 60, 
				16, 16, linkX, linkY, 16, 16);
			}
			if(lastButtonPressed == "up")
			{
				ctx.drawImage(link1, 62, 60, 
				16, 16, linkX, linkY, 16, 16);
			}
			if(lastButtonPressed == "left")
			{
				ctx.drawImage(link1, 30, 60, 
				16, 16, linkX, linkY, 16, 16);
			}
			if(lastButtonPressed == "right")
			{
				ctx.drawImage(link1, 91, 60, 
				16, 16, linkX, linkY, 16, 16);
			}
		}
	else if(isAttacking && hasSword)
	{
		if(currentAnimation == 0)
			{
				if(lastButtonPressed == "down")
				{
					ctx.drawImage(link1, 0, 60, 
					16, 16, linkX, linkY, 16, 16);
				}
				if(lastButtonPressed == "up")
				{
					ctx.drawImage(link1, 62, 60, 
					16, 16, linkX, linkY, 16, 16);
				}
				if(lastButtonPressed == "left")
				{
					ctx.drawImage(link1, 30, 60, 
					16, 16, linkX, linkY, 16, 16);
				}
				if(lastButtonPressed == "right")
				{
					ctx.drawImage(link1, 91, 60, 
					16, 16, linkX, linkY, 16, 16);
				}
			}
			else if(currentAnimation == 1)
			{
				if(lastButtonPressed == "down")
				{
					ctx.drawImage(link1, 0, 84, 
					16, 27, linkX, linkY, 16, 27);
					gameObjectCollision(linkX + 7, linkY + 16, gameObjects, 
							false, true, false, 
							false, false, "down");
				}
				if(lastButtonPressed == "up")
				{
					ctx.drawImage(link1, 62, 84, 
					16, 26, linkX, linkY-14, 16, 26);
					gameObjectCollision(linkX + 5, linkY-14, gameObjects, 
							false, true, false, 
							false, false, "up");
				}
				if(lastButtonPressed == "left")
				{
					ctx.drawImage(link1, 22, 84, 
					26, 27, linkX - 10, linkY - 8, 27, 27);
					gameObjectCollision(linkX - 10, linkY -1,  gameObjects, 
							false, true, false, 
							false, false, "left");
				}
				if(lastButtonPressed == "right")
				{
					ctx.drawImage(link1, 84, 84, 
					30, 26, linkX, linkY - 8, 26, 26);
					gameObjectCollision(linkX+ 16, linkY -1, gameObjects, 
							false, true, false, 
							false, false, "right");
				};
			}
			if(animationCounter >= 6)
			{
				currentAnimation++;
				animationCounter = 0;
				if(currentAnimation > 1)
				{
					currentAnimation = 0;
					isAttacking = false;
					canAttackAgain = true;
					
				}
			}
	}
	else if(leftPressed && !collision2(linkX - speed, linkY, gameMap))
	{
			linkX -= speed;
			if(currentAnimation == 0)
			{
				ctx.drawImage(link1, 30, 0, 16, 16, linkX, linkY, 16, 16);
			}
			else if(currentAnimation == 1)
			{
				ctx.drawImage(link1, 30, 30, 16, 16,linkX, linkY, 16, 16);
			}
			if(animationCounter >= 6)
			{
				currentAnimation++;
				animationCounter = 0;
				if(currentAnimation > 1)
				{
					currentAnimation = 0;
				}
			}
	}
	else if(rightPressed && !collision2(linkX + speed, linkY, gameMap))
	{
		linkX += speed;
		if(currentAnimation == 0)
			{
				ctx.drawImage(link1, 91, 0, 16, 16, linkX, linkY, 16, 16);
			}
			else if(currentAnimation == 1)
			{
				ctx.drawImage(link1, 91, 30, 16, 16,linkX, linkY, 16, 16);
			}
			if(animationCounter >= 6)
			{
				currentAnimation++;
				animationCounter = 0;
				if(currentAnimation > 1)
				{
					currentAnimation = 0;
				}
			}
	}
	else if(upPressed && !collision2(linkX, linkY - speed, gameMap))
	{
		linkY -= speed;
		if(currentAnimation == 0)
			{
				ctx.drawImage(link1, 62, 0, 16, 16, linkX, linkY, 16, 16);
			}
			else if(currentAnimation == 1)
			{
				ctx.drawImage(link1, 62, 30, 16, 16,linkX, linkY, 16, 16);
			}
			if(animationCounter >= 6)
			{
				currentAnimation++;
				animationCounter = 0;
				if(currentAnimation > 1)
				{
					currentAnimation = 0;
				}
			}
	}
	else if(downPressed && !collision2(linkX, linkY + speed, gameMap))
	{
		linkY += speed;
		if(currentAnimation == 0)
			{
				ctx.drawImage(link1, 0, 0, 16, 16, linkX, linkY, 16, 16);
			}
			else if(currentAnimation == 1)
			{
				ctx.drawImage(link1, 0, 30, 16, 16,linkX, linkY, 16, 16);
			}
			if(animationCounter >= 6)
			{
				currentAnimation++;
				animationCounter = 0;
				if(currentAnimation > 1)
				{
					currentAnimation = 0;
				}
			}
	}
	
	else
	{
		if(lastButtonPressed == "down")
		{
			ctx.drawImage(link1, 0, 0, 
			16, 16, linkX, linkY, 16, 16);
		}
		if(lastButtonPressed == "up")
		{
			ctx.drawImage(link1, 62, 0, 
			16, 16, linkX, linkY, 16, 16);
		}
		if(lastButtonPressed == "left")
		{
			ctx.drawImage(link1, 30, 0, 
			16, 16, linkX, linkY, 16, 16);
		}
		if(lastButtonPressed == "right")
		{
			ctx.drawImage(link1, 91, 0, 
			16, 16, linkX, linkY, 16, 16);
		}
	}
	}
}

class Point {
    constructor(x, y) {
        this.row = x;
        this.col = y;
    }
}

function collision2(x, y, map)
{
	if (x < -16 || x > 256 || y < 48 || y > 240) return true;
	blocks = [];
	
	for(let i = 0; i < map.length; i++)
	{
		for(let j = 0; j < map[i].length; j++)
			{
				if(map[i][j] != 2 && map[i][j] != 28 &&
				map[i][j] != 18
				&& map[i][j] != 6
				&& map[i][j] != 12
				&& map[i][j] != 14
				&& map[i][j] != 24
				&& map[i][j] != 30
				&& map[i][j] != 34
				&& map[i][j] != 58
				&& map[i][j] != 64
				&& map[i][j] != 70
				&& map[i][j] != 75
				&& map[i][j] != 76
				&& map[i][j] != 77
				&& map[i][j] != 93
				&& map[i][j] != 94
				&& map[i][j] != 95
				&& map[i][j] != 111
				&& map[i][j] != 112
				&& map[i][j] != 113
				&& map[i][j] != 81
				&& map[i][j] != 82
				&& map[i][j] != 83
				&& map[i][j] != 99
				&& map[i][j] != 100
				&& map[i][j] != 101
				&& map[i][j] != 117
				&& map[i][j] != 118
				&& map[i][j] != 119
				&& map[i][j] != 87
				&& map[i][j] != 88
				&& map[i][j] != 89
				&& map[i][j] != 105
				&& map[i][j] != 106
				&& map[i][j] != 107
				&& map[i][j] != 123
				&& map[i][j] != 124
				&& map[i][j] != 125
				&& map[i][j] != 126
				&& map[i][j] != 127
				&& map[i][j] != 128
				&& map[i][j] != 129
				&& map[i][j] != 131
				&& map[i][j] != 132
				&& map[i][j] != 133
				&& map[i][j] != 134
				&& map[i][j] != 135
				&& map[i][j] != 137
				&& map[i][j] != 138
				&& map[i][j] != 139
				&& map[i][j] != 140
				&& map[i][j] != 141
				&& map[i][j] != 143
				)
				{
					blocks.push(new Point(i, j));
				}
			}
	}

	for(let i = 0; i < blocks.length; i++)
		{
			if (x +4<= blocks[i].col*16 + 16 &&
			   x + 12 >= blocks[i].col*16 &&
			   y + 10 <= blocks[i].row*16 + 16 &&
			   y + 16 >= blocks[i].row*16 ) {
					return true;
				}
		}
	return false;	
}

function drawGameObjects()
{
	for(let i = 0; i < gameObjects.length; i++)
	{
		if(gameObjects[i].isSaleRupee)
		{
			gameObjects[i].counter+=1;
			if(gameObjects[i].counter%5==0)
			{
				gameObjects[i].rupeeImage+=1;
			}
			if(gameObjects[i].rupeeImage > 1)
			{
				gameObjects[i].rupeeImage = 0;
			}
			if(gameObjects[i].rupeeImage == 0)
			{
				ctx.drawImage(link1, 244, 225, 8, 16, 
						gameObjects[i].x, gameObjects[i].y, 8,16);
			}
			else
			{
				ctx.drawImage(link1, 274, 225, 8, 16, 
						gameObjects[i].x, gameObjects[i].y, 8, 16);
			}
			ctx.drawImage(hud, 519, 117, 8, 8, 
				gameObjects[i].x + 12, gameObjects[i].y + 6, 8, 8);
			
		}
		if (gameObjects[i].isTriforceFragment) {
            const fragment = gameObjects[i];
            const pulse = 0.5 + 0.5 * Math.sin(animationCounter / 10);
            ctx.fillStyle = pulse > 0.5 ? "#ffe27b" : "#e6ae3a";
            ctx.beginPath();
            ctx.moveTo(fragment.x + 4, fragment.y);
            ctx.lineTo(fragment.x + 10, fragment.y + 12);
            ctx.lineTo(fragment.x - 2, fragment.y + 12);
            ctx.closePath();
            ctx.fill();
        }
        if (gameObjects[i].isPickUpItem) {
            // Rendering must never award or remove items. Collision performs pickup.
            const item = gameObjects[i];
            const id = item.pickUpItemNum;
            if (id === 3) ctx.drawImage(link1, 393, 195, 8, 16, item.x, item.y, 8, 16);
            else if (id === 14) ctx.drawImage(hud, 555, 137, 8, 16, item.x, item.y, 8, 16);
            else if (id === 15) ctx.drawImage(link1, 334, 197, 12, 12, item.x, item.y, 12, 12);
            else if (id === 16) ctx.drawImage(link1, 364, 255, 8, 16, item.x, item.y, 8, 16);
            else {
                ctx.fillStyle = "#e8c65a";
                ctx.fillRect(item.x, item.y, Math.max(6, item.width || 8), Math.max(6, item.height || 8));
            }
            if (item.isSaleItem) {
                ctx.fillStyle = "#ffffff";
                ctx.font = "9px monospace";
                ctx.fillText(String(item.cost ?? ""), item.x - 6, item.y + 28);
            }
        }
		if(gameObjects[i].isText)
		{
			gameObjects[i].counter+=1;
			if(gameObjects[i].counter%5==0)
			{
				if(gameObjects[i].line1Full.length != gameObjects[i].line1Current.length)
				{
					gameObjects[i].line1Current = gameObjects[i].line1Full.substring(0, 
					gameObjects[i].line1Current.length + 1);
					playSound("./sounds/LOZ_Text_Slow.wav");
				}
				else if(gameObjects[i].line2Full.length != gameObjects[i].line2Current.length)
				{
					gameObjects[i].line2Current = gameObjects[i].line2Full.substring(0, 
					gameObjects[i].line2Current.length + 1);
					playSound("./sounds/LOZ_Text_Slow.wav");
				}
			}
			ctx.fillStyle = "white";
			ctx.font = "12px Arial";
			ctx.fillText(gameObjects[i].line1Current, 
			gameObjects[i].line1X, gameObjects[i].line1Y);
			ctx.fillText(gameObjects[i].line2Current, 
			gameObjects[i].line2X, gameObjects[i].line2Y);
		}
		if(gameObjects[i].flame)
		{
			gameObjects[i].counter+=1;
			if(gameObjects[i].counter < 8)
			{
				if(gameObjects[i].direction == "up")
				{
					gameObjects[i].y -= 2;
				}
				if(gameObjects[i].direction == "down")
				{
					gameObjects[i].y += 2;
				}
				if(gameObjects[i].direction == "left")
				{
					gameObjects[i].x -= 2;
				}
				if(gameObjects[i].direction == "right")
				{
					gameObjects[i].x += 2;
				}
			}
			else if(gameObjects[i].counter <  16)
			{
				gameObjectCollision(gameObjects[i].x, gameObjects[i].y, gameObjects, 
							false, false, false, 
							true, false, gameObjects[i].direction);
			}
			else
			{
				gameObjects.splice(i, 1);
				continue;
			}
			if(gameObjects[i].counter%5==0)
			{
				gameObjects[i].rupeeImage+=1;
			}
			if(gameObjects[i].rupeeImage > 1)
			{
				gameObjects[i].rupeeImage = 0;
			}
			if(gameObjects[i].rupeeImage == 0)
			{
				ctx.drawImage(chars2, 158, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
			}
			else
			{
				ctx.drawImage(chars1, 52, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
			}
		}
		if(gameObjects[i].isFlame)
		{
			gameObjects[i].counter+=1;
			if(gameObjects[i].counter%5==0)
			{
				gameObjects[i].rupeeImage+=1;
			}
			if(gameObjects[i].rupeeImage > 1)
			{
				gameObjects[i].rupeeImage = 0;
			}
			if(gameObjects[i].rupeeImage == 0)
			{
				ctx.drawImage(chars2, 158, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
			}
			else
			{
				ctx.drawImage(chars1, 52, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
			}
		}
		if(gameObjects[i].isOldMan)
		{
			ctx.drawImage(chars1, 1, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
		}
		if(gameObjects[i].isOldWoman)
		{
			ctx.drawImage(chars1, 35, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
		}
		if(gameObjects[i].isMerchant)
		{
			ctx.drawImage(chars1, 109, 11, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
		}
		if(gameObjects[i].isRupee)
		{
			gameObjects[i].counter+=1;
			if(gameObjects[i].counter%5==0)
			{
				gameObjects[i].rupeeImage+=1;
			}
			if(gameObjects[i].rupeeImage > 1)
			{
				gameObjects[i].rupeeImage = 0;
			}
			if(gameObjects[i].rupeeImage == 0)
			{
				ctx.drawImage(link1, 244, 225, 8, 16, 
						gameObjects[i].x, gameObjects[i].y, 8, 16);
			}
			else
			{
				ctx.drawImage(link1, 274, 225, 8, 16, 
						gameObjects[i].x, gameObjects[i].y, 8, 16);
			}
		}
		if(gameObjects[i].isEnemy)
		{
			
			if(gameObjects[i].enemyType == 1 || gameObjects[i].enemyType == 3)
			{
				gameObjects[i].counter++;
				
				
				
				if(gameObjects[i].enemyPath == null || 
				gameObjects[i].enemyPath.length == 0 )
				{
					let currRow = Math.floor(gameObjects[i].y/16);
					let currCol = Math.floor(gameObjects[i].x/16);
					getNewCoordinates(currRow, currCol, i);
				}
			
				if(gameObjects[i].needsToShoot)
				{
					gameObjects[i].shootCounter++;
					if(gameObjects[i].shootCounter == 100)
					{
						gO = new GameObject();
						
						gO.x = gameObjects[i].x;
						gO.y = gameObjects[i].y;
						if(gameObjects[i].direction == "down")
						{
							gO.ySpeed = 2;
						}
						if(gameObjects[i].direction == "up")
						{
							gO.ySpeed = -2;
						}
						if(gameObjects[i].direction == "right")
						{
							gO.xSpeed = 2;
						}
						if(gameObjects[i].direction == "left")
						{
							gO.xSpeed = -2;
						}
						gO.waterProjectile = false;
						gO.isPortal = false;
						gO.isRupee = false;
						gO.rockProjectile = true;
						gameObjects.push(gO);
						
					}
					if(gameObjects[i].shootCounter > 130)
					{
						gameObjects[i].needsToShoot = false;
						gameObjects[i].shootCounter = 0;
					}
					
				}
				else
				{
					if(gameObjects[i].enemyPath[gameObjects[i].enemyPath.length - 1] != null && 
					gameObjects[i].nextX == gameObjects[i].x && 
					gameObjects[i].nextY == gameObjects[i].y)
					{
						//console.log("end of current node");
						gameObjects[i].nextX = gameObjects[i].enemyPath[gameObjects[i].enemyPath.length - 1].c * 16;
						gameObjects[i].nextY = gameObjects[i].enemyPath[gameObjects[i].enemyPath.length - 1].r * 16;
						gameObjects[i].enemyPath.splice(gameObjects[i].enemyPath.length - 1,1);
						if(i == 1)
						{
							//console.log("This enemy now as a path of: ");
							for(let j = 0; j < gameObjects[i].enemyPath.length; j++)
							{
								//console.log("Path at " + j + " is :  " + gameObjects[i].enemyPath[j].r + "    and    "  + gameObjects[i].enemyPath[j].c);
							}
						}
						let chance = Math.floor(Math.random() * 60);
						if(chance == 0)
						{
							gameObjects[i].needsToShoot = true;
						}
					}
				}
				if(gameObjects[i].counter >= 10)
				{
					gameObjects[i].frame++;
					gameObjects[i].counter = 0;
					if(gameObjects[i].frame > 1)
					{
						gameObjects[i].frame = 0;
					}
				}
				if(gameObjects[i].enemyType == 1)
				{
					if(gameObjects[i].direction == "down")
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 0, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 0, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
					else if(gameObjects[i].direction == "up")
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 60, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 60, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
					else if(gameObjects[i].direction == "left")
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 30, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 30, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
					else
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 90, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 90, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
				}
				if(gameObjects[i].enemyType == 3)
				{
					if(gameObjects[i].direction == "down")
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 120, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 120, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
					else if(gameObjects[i].direction == "up")
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies,180, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 180, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
					else if(gameObjects[i].direction == "left")
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 150, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 150, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
					else
					{
						if(gameObjects[i].frame == 0)
						{
							ctx.drawImage(enemies, 210, 0, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
						if(gameObjects[i].frame == 1)
						{
							ctx.drawImage(enemies, 210, 30, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 16, 16);
						}
					}
				}
				
				if(gameObjects[i].needsBounce)
				{
					if(gameObjects[i].x != gameObjects[i].bounceX)
					{
						if(gameObjects[i].bounceX > gameObjects[i].x)
						{
							gameObjects[i].x += 4;
						}
						else if(gameObjects[i].bounceX < gameObjects[i].x)
						{
							gameObjects[i].x -= 4;
						}
					}
					else if(gameObjects[i].y != gameObjects[i].bounceY)
					{
						if(gameObjects[i].bounceY > gameObjects[i].y)
						{
							gameObjects[i].y += 4;
						}
						else if(gameObjects[i].bounceY < gameObjects[i].y)
						{
							gameObjects[i].y -= 4;
						}
					}
					else
					{
						gameObjects[i].needsBounce = false;
						if(gameObjects[i].health <= 0)
						{
							////console.log("its health is: " + gameObjects[i].health);
							
							let rupeeChance = Math.floor(Math.random()*10);
							if(rupeeChance < 2)
							{
								gO = new GameObject()
								gO.x = gameObjects[i].x + 4;
								gO.y = gameObjects[i].y;
								gO.width = 8;
								gO.height = 16;
								gO.isRupee = true;
								gO.rupeeValue = 1;
								gameObjects.push(gO);
							}
							gameObjects.splice(i,1);
						}
					}
				}
				else if(gameObjects[i].enemyPath.length != 0)
				{
					if(gameObjects[i].x != gameObjects[i].nextX)
					{
						if(gameObjects[i].nextX > gameObjects[i].x)
						{
							if(gameObjects[i].counter% gameObjects[i].speed == 0)
							{
								gameObjects[i].x += 2;
							}
							gameObjects[i].direction = "right";
						}
						else if(gameObjects[i].nextX < gameObjects[i].x)
						{
							if(gameObjects[i].counter% gameObjects[i].speed == 0)
							{
								gameObjects[i].x -= 2;
							}
							gameObjects[i].direction = "left";
						}
						
					}
					else if(gameObjects[i].y != gameObjects[i].nextY)
					{
						if(gameObjects[i].nextY > gameObjects[i].y)
						{
							if(gameObjects[i].counter% gameObjects[i].speed == 0)
							{
								gameObjects[i].y += 2;
							}
							gameObjects[i].direction = "down";
						}
						else if(gameObjects[i].nextY < gameObjects[i].y)
						{
							if(gameObjects[i].counter% gameObjects[i].speed == 0)
							{
								gameObjects[i].y -= 2;
							}
							gameObjects[i].direction = "up";
						}
					}
					else if(gameObjects[i].enemyPath.length == 1)
					{
						gameObjects[i].enemyPath = [];
						gameObjects[i].x = gameObjects[i].nextX;
						gameObjects[i].y = gameObjects[i].nextY;
					}
				}
			}
			if(gameObjects[i].enemyType == 2)
			{
				gameObjects[i].counter++;
				if(gameObjects[i].counter < 240)
				{
					ctx.drawImage(enemies, 180, 300, 16, 16, 
						gameObjects[i].x, gameObjects[i].y, 16, 16);
				}
				else if(gameObjects[i].counter == 240)
				{
					////new water projectile
					gO = new GameObject();
					gO.x = gameObjects[i].x; 
					gO.y = gameObjects[i].y; 
					gO.width = 8; 
					gO.height = 10;
					gO.waterProjectile = true;
					gO.isPortal = false;
					let adjustedX = gameObjects[i].x - linkX;
					let adjustedY = gameObjects[i].y - linkY;
					let angle = -1 * Math.atan2(adjustedX, adjustedY) - 
										Math.PI/2;
					gO.angle = angle;
					gameObjects.push(gO);
				}
				else if(gameObjects[i].counter < 420)
				{
					//hide under water
				}
				else if(gameObjects[i].counter > 420)
				{
					//move coords
					let count = 0;
					let newCol = Math.floor(Math.random() * 16);
					let newRow = Math.floor(Math.random() * 11) + 4;
					while(count < 60 && gameMap[newRow][newCol] != 91)
					{
						count++;
						newCol = Math.floor(Math.random() * 16);
						newRow = Math.floor(Math.random() * 11) + 4;
					}
					if (gameMap[newRow][newCol] == 91) {
						gameObjects[i].x = newCol * 16;
						gameObjects[i].y = newRow * 16;
					}
					gameObjects[i].counter = 0;
				}
			}
			
		}
		if(gameObjects[i].waterProjectile)
		{
				gameObjects[i].counter+=1;
				if(gameObjects[i].counter==0)
				{
					ctx.drawImage(enemies, 334, 33, 8, 10, 
							gameObjects[i].x, gameObjects[i].y, 8, 10);
				}
				else if(gameObjects[i].counter==1)
				{
					ctx.drawImage(enemies, 364, 33, 8, 10, 
							gameObjects[i].x, gameObjects[i].y, 8, 10);
				}
				else
				{
					ctx.drawImage(enemies, 394, 33, 8, 10, 
							gameObjects[i].x, gameObjects[i].y, 8, 10);
					gameObjects[i].counter = -1;
				}
				gameObjects[i].x += Math.cos(gameObjects[i].angle);
				gameObjects[i].y += Math.sin(gameObjects[i].angle);
				if(gameObjects[i].x < 0 || gameObjects[i].x > 256 ||
				gameObjects[i].y < 0 || gameObjects[i].y > 240)
				{
					gameObjects.splice(i, 1);
				}
			}			
		if(gameObjects[i].rockProjectile)
		{
			ctx.drawImage(enemies, 90, 300, 16, 16, 
							gameObjects[i].x, gameObjects[i].y, 10, 10);
			gameObjects[i].x += gameObjects[i].xSpeed;
			gameObjects[i].y += gameObjects[i].ySpeed;
		}
	}
}


function getNewCoordinates(currentRow, currentCol, index) {
    // Bounded search prevents freezing on isolated or fully blocked maps.
    const possible = [];
    for (let r = 4; r < gameMap.length; r++) {
        for (let c = 0; c < gameMap[r].length; c++) {
            if (gameMap[r][c] === 2 || gameMap[r][c] === 28) possible.push(new Pos(r, c));
        }
    }
    if (!possible.length) {
        gameObjects[index].enemyPath = [];
        return;
    }
    for (let attempt = 0; attempt < Math.min(24, possible.length * 2); attempt++) {
        const destination = possible[Math.floor(Math.random() * possible.length)];
        const path = aStar(new Pos(currentRow, currentCol), destination, gameMap);
        if (path.length > 1) {
            gameObjects[index].enemyPath = path;
            return;
        }
    }
    gameObjects[index].enemyPath = [new Pos(currentRow, currentCol)];
}

class Pos {
    constructor(row, col) {
        this.r = row;
        this.c = col;
    }
}

class Node {
    constructor(parent, position) {
        this.parent = parent;
        this.position = position;

        this.g = 0;
        this.h = 0;
        this.f = 0;
    }
}

///adapted from:
///https://medium.com/@nicholas.w.swift/easy-a-star-pathfinding-7e6689c7f7b2
function aStar(start, end, maze) {
    // Four-direction BFS: shortest walkable route, no duplicate open-set loops.
    const valid = (r, c) => maze[r] && (maze[r][c] === 2 || maze[r][c] === 28);
    if (!valid(start.r, start.c) || !valid(end.r, end.c)) return [];
    const visited = new Set([start.r + ":" + start.c]);
    const queue = [{position: new Pos(start.r, start.c), parent: null}];
    for (let cursor = 0; cursor < queue.length; cursor++) {
        const node = queue[cursor];
        if (node.position.r === end.r && node.position.c === end.c) {
            const path = [];
            for (let current = node; current; current = current.parent) {
                path.push(current.position);
            }
            return path;
        }
        for (const [dr, dc] of [[0,-1], [0,1], [-1,0], [1,0]]) {
            const r = node.position.r + dr;
            const c = node.position.c + dc;
            const key = r + ":" + c;
            if (!visited.has(key) && valid(r, c)) {
                visited.add(key);
                queue.push({position: new Pos(r, c), parent: node});
            }
        }
    }
    return [];
}

function gameObjectCollision(x, y, objects, isLink, isSword, isBomb, 
							isFlame, isArrow, direction)
{

	if(isLink)
	{
		for(let i = 0; i < objects.length; i++)
			{
				if (x <= objects[i].x + objects[i].width &&
				   x + 16 >= objects[i].x &&
				   y  <= objects[i].y + objects[i].height &&
				   y + 16 >= objects[i].y ) {
						if(objects[i].isPortal)
						{
                            const permission = DungeonSystem.tryPortal(
                                objects[i], objects, keyNum, fragmentCount, hasSword);
                            if (!permission.ok) {
                                showHint(permission.message);
                                continue;
                            }
                            if (permission.spentKey) {
                                keyNum = Math.max(0, keyNum - 1);
                                playSound("./sounds/LOZ_Door_Unlock.wav");
                            }
							if (!maps[objects[i].newMap]) continue;
                            gameMap = maps[objects[i].newMap].map;
                            gameObjects = maps[objects[i].newMap].gameobjects;
							lastMap = currentMap;
							currentMap = objects[i].newMap;
							
							addMapGameObjects(gameMap, gameObjects);
							if(objects[i].shiftsLeftRight)
							{
								linkX = objects[i].newLinkX;
							}
							else if(objects[i].shiftsUpDown)
							{
								linkY = objects[i].newLinkY;
							}
							else
							{
								linkX = objects[i].newLinkX;
								linkY = objects[i].newLinkY;
							}
							if (objects[i].dungeonId !== undefined) {
                                const room = DungeonSystem.roomInfo(currentMap);
                                showHint(room ? "Donjon " + (room.dungeonId + 1) +
                                    " : salle " + (room.room + 1) + "/6" :
                                    "Retour a la surface.");
                            }
                            saveGame();
							////console.log("Switching portals");
							break;
							
						}
						if (objects[i].isTriforceFragment && hasSword) {
                            objects.splice(i, 1);
                            DungeonSystem.fragmentClaimed(currentMap);
                            fragmentCount = Math.min(8, fragmentCount + 1);
                            showHint(fragmentCount === 8 ?
                                "8 fragments ! Rejoins la Montagne de la Mort." :
                                "Fragment " + fragmentCount + " / 8");
                            playSound("./sounds/LOZ_Get_Item.wav");
                            saveGame();
                            i--;
                            continue;
                        }
                        if (objects[i].isTriforceFragment && !hasSword) {
                            showHint("Trouve l'epee pour recuperer ce fragment !");
                        }
                        if (objects[i].isDungeonKey || objects[i].isDungeonSwitch ||
                            objects[i].isDungeonTreasure || objects[i].isDungeonRelic) {
                            const object = objects[i];
                            const reward = DungeonSystem.pickup(object, objects);
                            if (reward) {
                                showHint(reward.message);
                                if (reward.key) keyNum += reward.key;
                                if (reward.rupees) rupeeAmount = Math.min(999, rupeeAmount + reward.rupees);
                                if (reward.bombs) bombNum = Math.min(9, bombNum + reward.bombs);
                                if (reward.heal) currentLinkHearts = Math.min(linkHearts, currentLinkHearts + reward.heal);
                                playSound("./sounds/LOZ_Get_Item.wav");
                                if (reward.final && fragmentCount === 8) {
                                    gameWon = true;
                                    backgroundMusic.pause();
                                } else saveGame();
                                if (!object.isDungeonSwitch) i--;
                            }
                            continue;
                        }
                        if(objects[i].isPickUpItem)
                        {
							
							///There are a number of pick up items. The first 8 are selctable within
							/// the inventory screen. The following 6 sit on top of the selectable inventory
							/// and are automatically equipped and used by link.
							//0 - boomerang
							//1 - bomb
							//2 - bow and arrow
							//3 - candle
							//4 - flute
							//5 - meat
							//6 - potion(red or blue)
							//7 - magic rod
							//8 - raft
							//9 - book of magic
							//10 - ring
							//11 - ladder
							//12 - key magical
							//13 - bracelet
							//14 - wood sword
							//15 - large shield
							//16 - nonmagical key
							const item = objects[i];
                            const itemId = item.pickUpItemNum;
                            const price = item.isSaleItem ? Number(item.cost) || 0 : 0;
                            if (item.isSaleItem && rupeeAmount < price) {
                                showHint("Pas assez de rubis !");
                            }
                            if (!item.isSaleItem || rupeeAmount >= price) {
                                rupeeAmount = Math.max(0, rupeeAmount - price);
                                if (itemId === 14) {
                                    hasSword = true;
                                    swordEquipped = 1;
                                    playSound("./sounds/Item.mp3");
                                } else if (itemId === 16) {
                                    keyNum += 1;
                                } else if (itemId >= 0 && itemId < inventoryItems.length) {
                                    const collected = new GameObject();
                                    collected.pickUpItemNum = itemId;
                                    inventoryItems[itemId] = collected;
                                }
                                lastPickUpItem = itemId;
                                objects.splice(i, 1);
                                animationCounter = 0;
                                playPickUpItemAnimation = true;
                                if (item.isSaleItem || itemId === 14) destroySaleItems(objects);
                                saveGame();
                                i--;
                                continue;
                            }
                            
							break;
						}
						if((objects[i].waterProjectile || objects[i].rockProjectile || objects[i].isEnemy) && !linkNeedsToBounce && !linkIsInvincible)
						{
							//
							//linkNeedsToBounce = true;
							//getBounceLocLink(objects[i].direction);
							if(objects[i].rockProjectile && 
							((lastButtonPressed == "up" &&  objects[i].ySpeed >0) || 
							(lastButtonPressed == "down" &&  objects[i].ySpeed <0) ||
							(lastButtonPressed == "left" &&  objects[i].xSpeed >0) ||
							(lastButtonPressed == "right" &&  objects[i].xSpeed <0)))
							{
								playSound("./sounds/LOZ_Shield.wav");
								objects.splice(i,1);
								return;
							}
							playSound("./sounds/LOZ_Link_Hurt.wav");
							const hitByRock = objects[i].rockProjectile;
                            if (hitByRock) objects.splice(i,1);
                            currentLinkHearts -= .5;
							linkIsInvincible = true;
							invincibleTime = 30;
							if(currentLinkHearts <= 0)
							{
								gameOver = true;
                                backgroundMusic.pause();
                            }
                            if (hitByRock) { i--; continue; }
                        }
                        if(objects[i].isRupee)
						{
							rupeeAmount = Math.min(999, rupeeAmount + (objects[i].rupeeValue || 1));
                            objects.splice(i,1);
                            i--;
                            playSound("./sounds/LOZ_Get_Rupee.wav");
						}
					}
			}
	}
	else if(isFlame)
	{
		for(let i = 0; i < objects.length; i++)
			{
					if (x <= objects[i].x + objects[i].width &&
					x + 16>= objects[i].x &&
					y  <= objects[i].y + objects[i].height &&
					y + 16>= objects[i].y ) 
					{
						if(objects[i].isEnemy)
								{
									//
									if(objects[i].isDungeonBoss && objects[i].needsBounce) continue;
                                    objects[i].health -= 1;
									objects[i].needsBounce = true;
									getBounceLoc(objects[i], false,
											direction);
									if(objects[i].health == 0)
									{
										playSound("./sounds/LOZ_Enemy_Die.wav");
									}
									else
									{
										playSound("./sounds/LOZ_Enemy_Hit.wav");
									}
								}
					}
			}
	}
	else
	{
		let swordW = 11;
		let swordH = 3;
		if(lastButtonPressed == "up" ||
			lastButtonPressed == "down")
		{
			swordW = 3;
			swordH = 11;
		}
		
		for(let i = 0; i < objects.length; i++)
			{
				if(lastButtonPressed == "left")
				{
					if (x + 2 <= objects[i].x + objects[i].width &&
					x + 2 + swordW>= objects[i].x &&
					y + 6  <= objects[i].y + objects[i].height &&
					y + 6 + swordH >= objects[i].y ) 
					{
						//ctx.fillRect(x + 2, (y+6), swordW, swordH);
						if(objects[i].isEnemy)
								{
									//
									if(objects[i].isDungeonBoss && objects[i].needsBounce) continue;
                                    objects[i].health -= 1;
									objects[i].needsBounce = true;
									getBounceLoc(objects[i], false,
											direction);
									if(objects[i].health == 0)
									{
										playSound("./sounds/LOZ_Enemy_Die.wav");
									}
									else
									{
										playSound("./sounds/LOZ_Enemy_Hit.wav");
									}
								}
					}
				}
				else if(lastButtonPressed == "right")
				{
					if (x - 2<= objects[i].x + objects[i].width &&
					x - 2 + swordW>= objects[i].x &&
					y + 6  <= objects[i].y + objects[i].height &&
					y + 6 + swordH >= objects[i].y ) 
					{
						//ctx.fillRect(x - 2, (y+6), swordW, swordH);
						if(objects[i].isEnemy)
								{
									//
									if(objects[i].isDungeonBoss && objects[i].needsBounce) continue;
                                    objects[i].health -= 1;
									objects[i].needsBounce = true;
									getBounceLoc(objects[i], false,
											direction);
									if(objects[i].health == 0)
									{
										playSound("./sounds/LOZ_Enemy_Die.wav");
									}
									else
									{
										playSound("./sounds/LOZ_Enemy_Hit.wav");
									}
								}
					}
				}
				else if(lastButtonPressed == "up")
				{
					if (x - 2 <= objects[i].x + objects[i].width &&
					x - 2  + swordW>= objects[i].x &&
					y   <= objects[i].y + objects[i].height &&
					y  + swordH >= objects[i].y ) 
					{
						//ctx.fillRect(x - 2, y, swordW, swordH);
						if(objects[i].isEnemy)
								{
									//
									if(objects[i].isDungeonBoss && objects[i].needsBounce) continue;
                                    objects[i].health -= 1;
									objects[i].needsBounce = true;
									getBounceLoc(objects[i], false,
											direction);
									if(objects[i].health == 0)
									{
										playSound("./sounds/LOZ_Enemy_Die.wav");
									}
									else
									{
										playSound("./sounds/LOZ_Enemy_Hit.wav");
									}
								}
					}
				}
				else{
				
					if (x <= objects[i].x + objects[i].width &&
					x + swordW>= objects[i].x &&
					y  <= objects[i].y + objects[i].height &&
					y + swordH >= objects[i].y ) 
					{
						//ctx.fillRect(x, y, swordW, swordH);
						if(objects[i].isEnemy)
								{
									//
									if(objects[i].isDungeonBoss && objects[i].needsBounce) continue;
                                    objects[i].health -= 1;
									objects[i].needsBounce = true;
									getBounceLoc(objects[i], false,
											direction);
									if(objects[i].health == 0)
									{
										playSound("./sounds/LOZ_Enemy_Die.wav");
									}
									else
									{
										playSound("./sounds/LOZ_Enemy_Hit.wav");
									}
								}
					}
				}
		}
	}
}

function destroySaleItems(objects)
{
	for(let j = 0; j < objects.length; j++)
	{
		if(objects[j].isSaleItem)
		{
			objects.splice(j,1);
			j--;
		}
	}
}

function getBounceLoc(gObject, ignoresObjects, direction)
{
	let currRow = Math.floor(gObject.y/16);
	let currCol = Math.floor(gObject.x/16);
	if(direction == "up")
	{
		if(gameMap[currRow-1]?.[currCol] == 2)
		{
			gObject.bounceY = gObject.y - 16 ;
			gObject.bounceX = gObject.x;
		}
		else
		{
			gObject.bounceY = gObject.y;
			gObject.bounceX = gObject.x;
		}
	}
	if(direction == "down")
	{
		if(gameMap[currRow+1]?.[currCol] == 2)
		{
			gObject.bounceY = gObject.y + 16 ;
			gObject.bounceX = gObject.x;
		}
		else
		{
			gObject.bounceY = gObject.y;
			gObject.bounceX = gObject.x;
		}
	}
	if(direction == "left")
	{
		if(gameMap[currRow]?.[currCol-1] == 2)
		{
			gObject.bounceX = gObject.x - 16 ;
			gObject.bounceY = gObject.y;
		}
		else
		{
			gObject.bounceY = gObject.y;
			gObject.bounceX = gObject.x;
		}
	}
	if(direction == "right")
	{
		if(gameMap[currRow]?.[currCol+1] == 2)
		{
			gObject.bounceX = gObject.x + 16 ;
			gObject.bounceY = gObject.y;
		}
		else
		{
			gObject.bounceY = gObject.y;
			gObject.bounceX = gObject.x;
		}
	}
	////console.log("New bx and by is: " + gObject.bounceX + "  " + gObject.bounceY);
}

function getBounceLocLink(direction)
{
	linkBounceX = linkX;
	linkBounceY = linkY;
	if(direction == "up") 
	 { 
		 while(!linkCollision(linkX, linkBounceY - 2, gameObjects) &&  
				  linkY - 16 !=  linkBounceY) 
		{ 
			 
			 linkBounceY-= 2;
			
		 }
	 } 
	 if(direction == "down") 
	  { 
		 while(!linkCollision(linkX, linkBounceY + 2, gameObjects) &&  
				   linkY + 16 !=  linkBounceY) 
		 { 

			    linkBounceY += 2; 
		     } 
	     } 
	     if(direction == "left")	 
	     { 
		     while(!linkCollision(linkBounceX - 2, linkY , gameObjects) &&  
				     linkX - 16 !=  linkBounceX) 
		    { 
			
			    linkBounceX -= 2; 
		    } 
	     } 
	     if(direction == "right") 
	   { 
	        while(!linkCollision(linkBounceX + 2, linkY , gameObjects) &&  
				    linkX + 16 !=  linkBounceX) 
		    { 
			
			 linkBounceX += 2; 
		    }
	     } 
}

function drawHUD(offset)
{
	ctx.drawImage(hud, 258, 11, 256, 56, 
				0, 0 + offset, 256, 56);
	ctx.drawImage(hud, 2, 112, 16, 64, 
				176, 32 + offset, 64,  16);
	//draw Hearts
	let fullHearts = Math.floor(currentLinkHearts)
	let halfHearts = currentLinkHearts - fullHearts;
	for(let i = 0; i < linkHearts; i++)
	{
		let heartY = 40;
		let heartX = 176 + (i * 8);
		if(i > 7)
			{
				heartY = 40 - 8;
				heartX -= 64;
			}
			else
			{
				heartY = 40;
			}
		ctx.drawImage(hud, 627, 117, 8, 8, 
				heartX, heartY + offset, 8, 8);
	}
	let halfHeartX = 0;
	let halfHeartY = 0;
	for(let i = 0; i < fullHearts; i++)
	{
		let heartY = 40;
		let heartX = 176 + (i * 8);
		if(i > 7)
			{
				heartY = 40 - 8;
				heartX -= 64;
			}
			else
			{
				heartY = 40;
			}
		ctx.drawImage(hud, 645, 117, 8, 8, 
				heartX, heartY + offset, 8, 8);
		if(i == fullHearts - 1)
		{
			
			if(i > 6)
			{
				halfHeartY = 40 - 8;
				halfHeartX = 176 + ((i%7) * 8);
				
			}
			else
			{
				halfHeartY = 40;
				halfHeartX = 176 + (i * 8) + 8;
			}
		}	
	}
	
	if(halfHearts > 0 && fullHearts >= 1)
	{
		ctx.drawImage(hud, 636, 117, 8, 8, 
				halfHeartX, halfHeartY + offset, 8, 8);
	}
	else if(halfHearts > 0 && fullHearts == 0)
	{
		ctx.drawImage(hud, 636, 117, 8, 8, 
				176, 40 + offset, 8, 8);
	}
	
	
	////This draws the rupee values
	///cover with black
	ctx.drawImage(hud, 354, 36, 24, 6, 
				96, 10 + offset, 24, 50);
	///124
	if(rupeeAmount < 100)
	{
		ctx.drawImage(hud, 519, 117, 8, 8, 
				96, 16 + offset, 8, 8);
		let firstNum = rupeeAmount %10;
		ctx.drawImage(hud, 528 + (8*firstNum) + (1*firstNum), 117, 8, 8, 
				96 + 16, 16 + offset, 8, 8);
		let secondNum = Math.floor(rupeeAmount/10);
		ctx.drawImage(hud, 528 + (8*secondNum) + (1*secondNum), 117, 8, 8, 
				96 + 8, 16 + offset, 8, 8);
	}
	else{
		let firstNum = rupeeAmount %10;
		ctx.drawImage(hud, 528 + (8*firstNum) + (1*firstNum), 117, 8, 8, 
				96 + 16, 16 + offset, 8, 8);
		let secondNum = Math.floor(rupeeAmount/10);
		let thirdNum = Math.floor(rupeeAmount / 100) % 10;
		secondNum = ((rupeeAmount - thirdNum) - firstNum) / 10;
		ctx.drawImage(hud, 528 + (8*secondNum) + (1*secondNum), 117, 8, 8, 
				96 + 8, 16 + offset, 8, 8);
		thirdNum = Math.floor(rupeeAmount / 100);
		ctx.drawImage(hud, 528 + (8*thirdNum) + (1*thirdNum), 117, 8, 8, 
				96 , 16 + offset, 8, 8);
	}
	
	//draw bomb and key nums
	///key num
	ctx.drawImage(hud, 519, 117, 8, 8, 
				96, 32 + offset, 8, 8);
	ctx.drawImage(hud, 528 + (8*keyNum) + (1*keyNum), 117, 8, 8, 
				96 + 8, 32 + offset, 8, 8);
	///bomb num
	ctx.drawImage(hud, 519, 117, 8, 8, 
				96, 41 + offset, 8, 8);
	ctx.drawImage(hud, 528 + (8*bombNum) + (1*bombNum), 117, 8, 8, 
				96 + 8, 41 + offset, 8, 8);
	
	///Sword and B button items
	ctx.fillStyle = "black";
	ctx.fillRect(128, 24 + offset, 8, 16);
	ctx.fillRect(152, 24 + offset, 8, 16);
	if(swordEquipped == 1)
	{
		ctx.drawImage(hud, 555, 137, 8, 16, 
				152 , 24 + offset, 8, 16);
	}
	if(currentEquippedItem > -1)
	{
		switch(currentEquippedItem)
		{
			case 0:
				break;
			case 1:
				break;
			case 2:
				break;
			case 3:
				ctx.drawImage(link1, 393, 195, 8, 16, 
								128, 24 + offset, 8, 16);
				break;
		}
	}
	
	///Fill map location in with gray
	ctx.fillStyle = "gray";
	ctx.fillRect(16, 8 + offset, 64, 48);
	let linkLoc = 0;
	if(currentMap > 127)
	{
		linkLoc = lastMap;
	}
	else
	{
		linkLoc = currentMap;
	}	
	
	let mapCol = linkLoc%16;
	let mapRow = Math.floor(linkLoc/16);
	ctx.fillStyle = "green";
	ctx.fillRect(16 + (mapCol * 4), 8 + (mapRow * 6), 4, 6);
    ctx.fillStyle = "#f8d374";
    ctx.font = "8px monospace";
    ctx.fillText("TRI " + fragmentCount + "/8", 200, 12 + offset);
}

function drawGameStart() {
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 17px monospace";
    ctx.fillText("ZELDA JS", 128, 101);
    ctx.font = "11px monospace";
    ctx.fillText("Entree / START : jouer", 128, 128);
    ctx.fillText("N : normale   L : LYLINK equipe", 128, 148);
    ctx.fillText("F6 sauver   F9 charger", 128, 168);
    ctx.fillText("9 donjons - 8 fragments - Ganon", 128, 187);
    ctx.textAlign = "left";
}

function drawGameWin() {
    ctx.fillStyle = "#0e2519";
    ctx.fillRect(0, 56, 256, 184);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe588";
    ctx.font = "bold 15px monospace";
    ctx.fillText("GANON VAINCU !", 128, 110);
    ctx.font = "12px monospace";
    ctx.fillText("Les neuf donjons sont vaincus", 128, 139);
    ctx.fillText("Entree : rejouer", 128, 163);
    ctx.textAlign = "left";
}

function drawGameOver() {
    ctx.fillStyle = "#150909";
    ctx.fillRect(0, 56, 256, 184);
    ctx.fillStyle = "#ffe4a8";
    ctx.textAlign = "center";
    ctx.font = "bold 23px monospace";
    ctx.fillText("GAME OVER", 128, 119);
    ctx.font = "11px monospace";
    ctx.fillText("Entree : recommencer", 128, 153);
    ctx.textAlign = "left";
}

function linkCollision(x, y, objects)
{
	for(let i = 0; i < objects.length; i++)
	{
		if (x <= objects[i].x + objects[i].width &&
		   x + 16 >= objects[i].x &&
		   y + 10 <= objects[i].y + objects[i].height &&
		   y + 16 >= objects[i].y ) {
				return true;
			}
	}
	return false;
}

function alreadyContainsPortal(x, y)
{
	for(let i = 0; i < gameObjects.length; i++)
	{
		if(gameObjects[i].x == x && gameObjects[i].y == y && gameObjects[i].isPortal)
		{
			return true;
		}
	}

	return false;
}


function addMapGameObjects(levelMap, objectArray)
{
    // Cave portals are authored in mapsFileEdited.js; only overworld gets auto exits.
    if (currentMap < 0 || currentMap >= 128) return;
	for(let i = 4; i < levelMap.length; i++)
	{
		for(let j = 0; j < levelMap[0].length; j++)
		{
			let linkCanWalkSpaces = [2,28,18,6,12,14,24,30,34,58,64,70,75,76,77,
			93,94,95,111,112,113,81,82,86,99,100,101,117,118,119,87,88,89,105,
			106,107,123,124,125,126,127,128,129,131,132,133,134,135,137,138,139,
			140,141,143];
			if(i == 4 && currentMap >= 16)
			{
				if(linkCanWalkSpaces.includes(levelMap[i][j]))
				{
					gO = new GameObject()
					gO.x = j * 16;
					gO.y = 3 * 16; ///portal at y == 48
					gO.width = 16;
					gO.height = 16;
					gO.newMap = currentMap - 16;
					gO.newLinkX = (j * 16) +1; 
					gO.newLinkY = 223;
					gO.isPortal = true;
					gO.shiftsUpDown = true;
					if(!alreadyContainsPortal(j * 16, 3 * 16))
					{
						gameObjects.push(gO);
					}
				}
			}
			else if(i == 14 && currentMap < 112)
			{
				if(linkCanWalkSpaces.includes(levelMap[i][j]))
				{
					gO = new GameObject()
					gO.x = j * 16;
					gO.y = (i + 1) * 16;
					gO.width = 16;
					gO.height = 16;
					gO.newMap = currentMap + 16;
					gO.newLinkX = (j * 16) + 1;
					gO.newLinkY = 81;
					gO.isPortal = true;
					gO.shiftsUpDown = true;
					if(!alreadyContainsPortal(j * 16, (i + 1) * 16))
					{
						gameObjects.push(gO);
					}
				}
			}
			else if(j == 0 && currentMap % 16 != 0)
			{
				if(linkCanWalkSpaces.includes(levelMap[i][j]))
				{
					gO = new GameObject()
					gO.x = -16;
					gO.y = i * 16;
					gO.width = 16;
					gO.height = 16;
					gO.newMap = currentMap - 1;
					gO.newLinkX = 223;
					gO.newLinkY = (i * 16) - 1;
					gO.isPortal = true;
					gO.shiftsLeftRight = true;
					if(!alreadyContainsPortal(-16, i * 16))
					{
						gameObjects.push(gO);
					}
				}
			}
			else if(j == 15 && currentMap % 16 != 15)
			{
				if(linkCanWalkSpaces.includes(levelMap[i][j]))
				{
					gO = new GameObject()
					gO.x = 256;
					gO.y = i * 16;
					gO.width = 16;
					gO.height = 16;
					gO.newMap = currentMap + 1;
					gO.newLinkX = 1;
					gO.newLinkY = (i * 16) - 2;
					gO.isPortal = true;
					gO.shiftsLeftRight = true;
					if(!alreadyContainsPortal(256, (i * 16)))
					{
						gameObjects.push(gO);
					}
				}
			}

		}
	}
}

function drawInventoryScreen(offset)
{
	ctx.drawImage(hud, 1, 11, 256, 88, 
				0, -200 + offset, 256, 88);
	ctx.drawImage(hud, 1, 112, 256, 88, 
				0, -112 + offset, 256,  88);
	ctx.drawImage(hud, 519, 42, 96, 48, 
				 80, -112 + offset + 16, 96,  48);
	if(leftPressed && cursorX > 132)
	{
		leftPressed = false;
		cursorX -= 15;
	}
	if(rightPressed && cursorX < 200)
	{
		rightPressed = false;
		cursorX += 15;
	}
	if(upPressed && cursorY + offset > 42)
	{
		upPressed = false;
		cursorY -= 15;
	}
	if(downPressed && cursorY + offset < 43)
	{
		downPressed = false;
		cursorY += 15;
	}
	ctx.drawImage(hud, 536, 137, 16, 16, cursorX, cursorY + offset, 16, 16);
	
	if(inventoryItems[3] != null)
	{
		ctx.drawImage(link1, 393, 195, 8, 16, 
							204, 48 + offset - 200, 8, 16);
	}
	if(isAttacking)
    {
        if(cursorX == 202 && cursorY == -152 && inventoryItems[3] !== null)
            currentEquippedItem = 3;
        isAttacking = false;
        canAttackAgain = true;
    }
	
	switch(currentEquippedItem)
	{
		case 0:
			break;
		case 1:
			break;
		case 2:
			break;
		case 3:
			ctx.drawImage(link1, 393, 195, 8, 16, 
							69, 48 + offset - 200, 8, 16);
			break;
	}
}

function draw () {
   setTimeout(function() {
   requestAnimationFrame(draw);
   ctx.fillStyle = "rgb(0,0,0)";
   ctx.fillRect(0,0,256,240);
   ///all code goes here
    if (gameWon) {
        drawGameWin();
        return;
    }
    if (gameOver) {
        drawGameOver();
        return;
    }
    if (!hasGameStarted) {
        drawGameStart();
    } else {
		if(needInventoryScreen)
		{	
			if(!returnToGame)
			{
				inventoryOffset+=2;
				if(inventoryOffset > 184)
				{
					inventoryOffset = 184;
				}
			}
			else
			{
				inventoryOffset-=2;
				if(inventoryOffset < 0)
				{
					inventoryOffset = 0;
					needInventoryScreen = false;
				}
			}
			drawHUD(inventoryOffset);
			drawInventoryScreen(inventoryOffset);
		}
		else
		{
			invincibleTime--;
			if(invincibleTime <= 0)
			{
				linkIsInvincible = false;
			}
			drawMap(gameMap);
            DungeonSystem.draw(ctx, currentMap, gameObjects, animationCounter);
			drawLink();
			drawGameObjects();
            const bossClear = DungeonSystem.update(currentMap, gameObjects);
            if (bossClear) {
                showHint(bossClear.message);
                playSound("./sounds/LOZ_Boss_Scream1.wav");
                saveGame();
            }
			drawHUD(inventoryOffset);
			gameObjectCollision(linkX, linkY, gameObjects, true, false, false, false, false);
            if (hintFrames > 0) {
                hintFrames--;
                ctx.fillStyle = "#132431";
                ctx.fillRect(9, 68, 238, 17);
                ctx.fillStyle = "#ffe588";
                ctx.font = "9px monospace";
                ctx.fillText(hintMessage, 13, 80);
            }
            if (saveNotice > 0) {
                saveNotice--;
                ctx.fillStyle = "#ffffff";
                ctx.font = "9px monospace";
                ctx.fillText("Sauvegarde OK", 174, 225);
            }
		}
	}
   },1000/fps);
}
draw();

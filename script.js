const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const mainMenu = document.getElementById('main-menu');
const hud = document.getElementById('hud');
const progressBar = document.getElementById('progress-bar');
const crashScreen = document.getElementById('crash-screen');

// Ensure crisp rendering
canvas.width = 800;
canvas.height = 450;

// --- GAME CONSTANTS ---
const GRAVITY = 0.6;
const JUMP_FORCE = -10.5;
const SPEED = 6.5;
const GROUND_Y = 380;
const BLOCK_SIZE = 40;

// --- STATE MANAGEMENT ---
let gameState = "MENU"; // MENU, PLAYING, CRASHED
let currentLevelData = [];
let cameraX = 0;
let attempt = 1;

let player = {
    x: 200, y: 0, w: 30, h: 30,
    dy: 0,
    mode: 'CUBE', // CUBE, SHIP
    rotation: 0,
    onGround: false,
    dead: false
};

let input = { held: false, jumpPressed: false };

// --- LEVEL DESIGN (Grid System) ---
// 0: Air, 1: Block, 2: Spike, 3: Ship Portal, 4: Cube Portal
// Y represents height from floor (0 = floor, 1 = 1 block high)
const LEVEL_1 = [
    {x: 10, y: 0, t: 2}, {x: 20, y: 0, t: 1}, {x: 23, y: 0, t: 2}, 
    {x: 28, y: 0, t: 1}, {x: 29, y: 0, t: 1}, {x: 35, y: 0, t: 2}, {x: 36, y: 0, t: 2},
    {x: 45, y: 0, t: 1}, {x: 46, y: 1, t: 1}, {x: 47, y: 2, t: 1}, // Stairs
    {x: 55, y: 0, t: 2}, {x: 56, y: 0, t: 2}, {x: 57, y: 0, t: 2}, // Triple Spike
    {x: 65, y: 2, t: 3}, // SHIP PORTAL
    {x: 75, y: 2, t: 1}, {x: 85, y: 5, t: 1}, {x: 95, y: 2, t: 1},
    {x: 110, y: 0, t: 4}, // CUBE PORTAL
    {x: 120, y: 0, t: 2}, {x: 121, y: 0, t: 2}, {x: 122, y: 0, t: 2}
];

const LEVEL_2 = [
    {x: 10, y: 0, t: 1}, {x: 11, y: 0, t: 2}, {x: 15, y: 1, t: 1},
    {x: 20, y: 0, t: 2}, {x: 20.5, y: 0, t: 2}, 
    {x: 30, y: 2, t: 1}, {x: 32, y: 3, t: 1}, {x: 34, y: 4, t: 1},
    {x: 40, y: 0, t: 3}, // Ship
    {x: 50, y: 1, t: 1}, {x: 50, y: 7, t: 1},
    {x: 60, y: 2, t: 1}, {x: 60, y: 6, t: 1},
    {x: 80, y: 0, t: 4}, // Cube
    {x: 90, y: 0, t: 2}, {x: 95, y: 0, t: 2}, {x: 100, y: 0, t: 2}
];

const LEVEL_3 = [
    {x: 5, y: 0, t: 2}, {x: 10, y: 0, t: 2}, {x: 15, y: 0, t: 3},
    {x: 30, y: 4, t: 1}, {x: 40, y: 2, t: 1}, {x: 50, y: 6, t: 1},
    {x: 70, y: 0, t: 4},
    {x: 80, y: 0, t: 1}, {x: 81, y: 0, t: 2}, {x: 82, y: 0, t: 1}
];

const LEVELS = [LEVEL_1, LEVEL_2, LEVEL_3];

// --- INPUT HANDLERS ---
window.addEventListener('mousedown', () => { input.held = true; input.jumpPressed = true; });
window.addEventListener('mouseup', () => { input.held = false; });
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
        input.held = true;
        input.jumpPressed = true;
        if (gameState === "MENU") startGame(0); // Quick start
    }
});
window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') input.held = false;
});

// --- CORE FUNCTIONS ---
function startGame(lvlIndex) {
    mainMenu.style.display = 'none';
    hud.style.display = 'block';
    gameState = "PLAYING";
    
    // Parse Level Data
    currentLevelData = LEVELS[lvlIndex].map(obj => ({
        x: obj.x * BLOCK_SIZE,
        y: GROUND_Y - (obj.y * BLOCK_SIZE) - BLOCK_SIZE, // Convert grid Y to pixels
        w: BLOCK_SIZE,
        h: BLOCK_SIZE,
        type: obj.t
    }));

    resetPlayer();
    loop();
}

function resetPlayer() {
    player.x = 200;
    player.y = GROUND_Y - player.h;
    player.dy = 0;
    player.mode = "CUBE";
    player.rotation = 0;
    player.dead = false;
    cameraX = 0;
    crashScreen.style.display = 'none';
}

function crash() {
    if (player.dead) return;
    player.dead = true;
    crashScreen.style.display = 'flex';
    
    setTimeout(() => {
        resetPlayer();
    }, 800);
}

// --- PHYSICS & COLLISION ---
function update() {
    if (player.dead) return;

    // Move Camera
    cameraX += SPEED;

    // --- 1. APPLY GRAVITY/PHYSICS ---
    if (player.mode === 'CUBE') {
        player.dy += GRAVITY;
        
        // Rotation Visuals
        if (!player.onGround) player.rotation += 6;
        else player.rotation = Math.round(player.rotation / 90) * 90;

        // Jump
        if (input.held && player.onGround) {
            player.dy = JUMP_FORCE;
            player.onGround = false;
        }
    } else if (player.mode === 'SHIP') {
        player.dy += input.held ? -0.4 : 0.4; // Thrust vs Gravity
        if (player.dy > 8) player.dy = 8;     // Cap fall speed
        if (player.dy < -8) player.dy = -8;   // Cap rise speed
        player.rotation = player.dy * 2;
    }

    player.y += player.dy;

    // --- 2. FLOOR/CEILING BOUNDS ---
    if (player.y > GROUND_Y - player.h) {
        player.y = GROUND_Y - player.h;
        player.dy = 0;
        player.onGround = true;
    } else {
        player.onGround = false;
    }
    
    if (player.y < 0) { // Ceiling
        player.y = 0;
        player.dy = 0;
    }

    // --- 3. OBJECT COLLISION ---
    // Define Player Hitbox
    let pRect = {
        l: player.x + 4, 
        r: player.x + player.w - 4, 
        t: player.y + 4, 
        b: player.y + player.h
    };

    currentLevelData.forEach(obj => {
        let oRect = {
            l: obj.x - cameraX,
            r: obj.x - cameraX + obj.w,
            t: obj.y,
            b: obj.y + obj.h
        };

        // Check if Object is on screen
        if (oRect.r < 0 || oRect.l > 800) return;

        // AABB Collision Check
        if (pRect.r > oRect.l && pRect.l < oRect.r && 
            pRect.b > oRect.t && pRect.t < oRect.b) {
            
            // TYPE 2: SPIKE (Instant Death)
            if (obj.type === 2) crash();

            // TYPE 3/4: PORTALS
            if (obj.type === 3) player.mode = 'SHIP';
            if (obj.type === 4) player.mode = 'CUBE';

            // TYPE 1: BLOCK (Complex Logic)
            if (obj.type === 1) {
                // Determine collision side based on previous position
                let prevY = player.y - player.dy;
                let prevBottom = prevY + player.h;

                // Case A: Landed on Top
                if (prevBottom <= oRect.t + 15 && player.dy >= 0) {
                    player.y = oRect.t - player.h;
                    player.dy = 0;
                    player.onGround = true;
                }
                // Case B: Hit the Bottom (Head bump)
                else if (prevY >= oRect.b - 15 && player.dy < 0) {
                    player.y = oRect.b;
                    player.dy = 0;
                }
                // Case C: Hit the Side (DEATH)
                else {
                    crash();
                }
            }
        }
    });

    // Update Progress Bar
    let maxDist = currentLevelData[currentLevelData.length-1].x;
    let percent = Math.min((cameraX / maxDist) * 100, 100);
    progressBar.style.width = percent + "%";
}

// --- RENDERING ---
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Background
    let bgCol = player.mode === 'SHIP' ? '#220033' : '#001133';
    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Floor
    ctx.fillStyle = '#000';
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(canvas.width, GROUND_Y); ctx.stroke();

    // Draw Player
    ctx.save();
    ctx.translate(player.x + player.w/2, player.y + player.h/2);
    ctx.rotate(player.rotation * Math.PI / 180);
    ctx.fillStyle = player.mode === 'SHIP' ? '#ff55aa' : '#00ffff';
    ctx.fillRect(-player.w/2, -player.w/2, player.w, player.w);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.strokeRect(-player.w/2, -player.w/2, player.w, player.w);
    
    // Draw Face
    ctx.fillStyle = 'black';
    ctx.fillRect(5, -5, 8, 8); // Eye
    ctx.restore();

    // Draw Objects
    currentLevelData.forEach(obj => {
        let drawX = obj.x - cameraX;
        if (drawX > -50 && drawX < 850) {
            
            // BLOCK
            if (obj.type === 1) {
                ctx.fillStyle = 'transparent'; // Hollow look
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                ctx.strokeRect(drawX, obj.y, obj.w, obj.h);
                // Inner Detail
                ctx.globalAlpha = 0.2;
                ctx.fillStyle = 'white';
                ctx.fillRect(drawX, obj.y, obj.w, obj.h);
                ctx.globalAlpha = 1.0;
            } 
            // SPIKE
            else if (obj.type === 2) {
                ctx.fillStyle = 'red';
                ctx.beginPath();
                ctx.moveTo(drawX, obj.y + obj.h);
                ctx.lineTo(drawX + obj.w/2, obj.y);
                ctx.lineTo(drawX + obj.w, obj.y + obj.h);
                ctx.fill();
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
            // PORTALS
            else if (obj.type === 3 || obj.type === 4) {
                ctx.fillStyle = obj.type === 3 ? 'pink' : 'cyan';
                ctx.fillRect(drawX, 0, 30, 450);
            }
        }
    });
}

// --- GAME LOOP ---
function loop() {
    if (gameState === "PLAYING") {
        update();
        draw();
    }
    requestAnimationFrame(loop);
}

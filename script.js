// 🚀 Kids JavaScript Journey - Interactive Code!

// ========== Lesson Navigation ==========
function showLesson(lessonNumber) {
    // Hide all lessons
    const lessons = document.querySelectorAll('.lesson');
    lessons.forEach(lesson => lesson.classList.add('hidden'));

    // Remove active class from all buttons
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => btn.classList.remove('active'));

    // Show selected lesson
    document.getElementById('lesson-' + lessonNumber).classList.remove('hidden');

    // Add active class to clicked button
    navButtons[lessonNumber - 1].classList.add('active');

    // Stop any running animations
    stopAllAnimations();
}

// ========== Lesson 1: Say Hello! ==========
function runLesson1() {
    let myName = "SuperCoder";
    let message = "Hello, " + myName + "! 🎉";
    console.log(message);
    document.getElementById('output-1').innerHTML = message;
}

// ========== Lesson 2: Draw & Color ==========
function runLesson2() {
    let canvas = document.getElementById('canvas-2');
    let ctx = canvas.getContext('2d');

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw a yellow sun
    ctx.fillStyle = 'yellow';
    ctx.beginPath();
    ctx.arc(100, 100, 50, 0, Math.PI * 2);
    ctx.fill();

    // Add sun rays
    ctx.strokeStyle = 'orange';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        let angle = (Math.PI * 2 * i) / 12;
        let x1 = 100 + Math.cos(angle) * 60;
        let y1 = 100 + Math.sin(angle) * 60;
        let x2 = 100 + Math.cos(angle) * 75;
        let y2 = 100 + Math.sin(angle) * 75;
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }

    // Draw a blue sky
    ctx.fillStyle = 'lightblue';
    ctx.fillRect(200, 50, 150, 100);

    // Draw a cloud
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(250, 70, 20, 0, Math.PI * 2);
    ctx.arc(270, 70, 25, 0, Math.PI * 2);
    ctx.arc(290, 70, 20, 0, Math.PI * 2);
    ctx.fill();
}

// ========== Lesson 3: Make It Move! ==========
let animationLesson3;
let x3 = 50;
let speed3 = 2;

function runLesson3() {
    const canvas = document.getElementById('canvas-3');
    const ctx = canvas.getContext('2d');

    function animate() {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw ball
        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(x3, 100, 20, 0, Math.PI * 2);
        ctx.fill();

        // Add shine to ball
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(x3 - 7, 93, 8, 0, Math.PI * 2);
        ctx.fill();

        // Move ball
        x3 += speed3;

        // Bounce at edges
        if (x3 > 380 || x3 < 20) {
            speed3 = -speed3;
        }

        animationLesson3 = requestAnimationFrame(animate);
    }

    stopLesson3(); // Stop any existing animation
    animate();
}

function stopLesson3() {
    if (animationLesson3) {
        cancelAnimationFrame(animationLesson3);
        animationLesson3 = null;
    }
    x3 = 50;
    speed3 = 2;
}

// ========== Lesson 4: Fun with Numbers ==========
function runLesson4() {
    let number = Math.floor(Math.random() * 6) + 1;
    console.log("You rolled: " + number);

    const diceEmojis = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    document.getElementById('dice-display').innerHTML = diceEmojis[number - 1];
    document.getElementById('dice-number').innerHTML = number;

    // Add animation
    const display = document.getElementById('dice-display');
    display.style.transform = 'rotate(360deg)';
    setTimeout(() => {
        display.style.transform = 'rotate(0deg)';
    }, 300);
}

// Number Guessing Game
let secretNumber = Math.floor(Math.random() * 10) + 1;
let guessCount = 0;

function checkGuess() {
    const guessInput = document.getElementById('guess-input');
    const guess = parseInt(guessInput.value);
    const output = document.getElementById('guess-output');
    guessCount++;

    if (isNaN(guess)) {
        output.innerHTML = "Please enter a number! 🤔";
        output.style.background = '#fff3cd';
        return;
    }

    if (guess === secretNumber) {
        output.innerHTML = `🎉 YES! You got it in ${guessCount} tries! The number was ${secretNumber}! 🎉`;
        output.style.background = '#d4edda';
        // Reset game
        setTimeout(() => {
            secretNumber = Math.floor(Math.random() * 10) + 1;
            guessCount = 0;
            guessInput.value = '';
            output.innerHTML = '';
        }, 3000);
    } else if (guess < secretNumber) {
        output.innerHTML = "📈 Too low! Try a bigger number!";
        output.style.background = '#cce5ff';
    } else {
        output.innerHTML = "📉 Too high! Try a smaller number!";
        output.style.background = '#f8d7da';
    }
}

// ========== Lesson 5: Magic Buttons ==========
function changeColor(color) {
    let box = document.getElementById('magic-box');
    box.style.backgroundColor = color;
    box.innerHTML = "I'm " + color + "! 🎨";

    // Add bounce animation
    box.style.transform = 'scale(1.1)';
    setTimeout(() => {
        box.style.transform = 'scale(1)';
    }, 200);
}

// ========== Lesson 6: Mini Game ==========
let gameScore = 0;
let gameTimeLeft = 10;
let gameInterval;
let gameRunning = false;

function startGame() {
    if (gameRunning) return;

    gameScore = 0;
    gameTimeLeft = 10;
    gameRunning = true;

    document.getElementById('score').innerHTML = gameScore;
    document.getElementById('timer').innerHTML = gameTimeLeft;
    document.getElementById('game-result').innerHTML = '';
    document.getElementById('click-button').disabled = false;

    gameInterval = setInterval(() => {
        gameTimeLeft--;
        document.getElementById('timer').innerHTML = gameTimeLeft;

        if (gameTimeLeft <= 0) {
            endGame();
        }
    }, 1000);
}

function clickTarget() {
    if (!gameRunning) {
        document.getElementById('game-result').innerHTML = '⚠️ Click "Start Game" first!';
        return;
    }

    gameScore++;
    document.getElementById('score').innerHTML = gameScore;

    // Add click animation
    const button = document.getElementById('click-button');
    button.style.transform = 'scale(0.9)';
    setTimeout(() => {
        button.style.transform = 'scale(1)';
    }, 100);
}

function endGame() {
    clearInterval(gameInterval);
    gameRunning = false;
    document.getElementById('click-button').disabled = true;

    let message = '';
    if (gameScore >= 30) {
        message = `🏆 WOW! ${gameScore} clicks! You're a SUPER CLICKER! 🏆`;
    } else if (gameScore >= 20) {
        message = `🌟 Amazing! ${gameScore} clicks! You're really fast! 🌟`;
    } else if (gameScore >= 10) {
        message = `👍 Good job! ${gameScore} clicks! Keep practicing! 👍`;
    } else {
        message = `😊 You got ${gameScore} clicks! Try again to beat your score! 😊`;
    }

    document.getElementById('game-result').innerHTML = message;
}

// ========== Playground Code Execution ==========
let animationPlayground3;
let xPlayground = 50;

function runPlayground(lessonNumber) {
    const code = document.getElementById('code-' + lessonNumber).value;

    try {
        if (lessonNumber === 1) {
            // Lesson 1: Run the code
            eval(code);
        } else if (lessonNumber === 2) {
            // Lesson 2: Draw on canvas
            eval(code);
        } else if (lessonNumber === 3) {
            // Lesson 3: Animation
            stopPlayground3();

            // Get custom values from code
            let ballSpeed = 3;
            let ballColor = 'blue';
            let ballSize = 25;

            // Extract values from user code (simple parsing)
            const speedMatch = code.match(/ballSpeed\s*=\s*(\d+)/);
            const colorMatch = code.match(/ballColor\s*=\s*['"](\w+)['"]/);
            const sizeMatch = code.match(/ballSize\s*=\s*(\d+)/);

            if (speedMatch) ballSpeed = parseInt(speedMatch[1]);
            if (colorMatch) ballColor = colorMatch[1];
            if (sizeMatch) ballSize = parseInt(sizeMatch[1]);

            const canvas = document.getElementById('canvas-playground-3');
            const ctx = canvas.getContext('2d');
            let xPos = ballSize;
            let speed = ballSpeed;

            function animatePlayground() {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                // Draw ball
                ctx.fillStyle = ballColor;
                ctx.beginPath();
                ctx.arc(xPos, 125, ballSize, 0, Math.PI * 2);
                ctx.fill();

                // Add shine
                ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.beginPath();
                ctx.arc(xPos - ballSize/3, 125 - ballSize/3, ballSize/3, 0, Math.PI * 2);
                ctx.fill();

                xPos += speed;

                if (xPos > canvas.width - ballSize || xPos < ballSize) {
                    speed = -speed;
                }

                animationPlayground3 = requestAnimationFrame(animatePlayground);
            }

            animatePlayground();
        } else if (lessonNumber === 5) {
            // Lesson 5: Magic box
            eval(code);
            myMagic();
        }
    } catch (error) {
        console.error('Oops! There was an error:', error);
        alert('Oops! Something went wrong. Check your code and try again! 😊');
    }
}

function stopPlayground3() {
    if (animationPlayground3) {
        cancelAnimationFrame(animationPlayground3);
        animationPlayground3 = null;
    }
}

function stopAllAnimations() {
    stopLesson3();
    stopPlayground3();
    if (gameInterval) {
        clearInterval(gameInterval);
        gameRunning = false;
    }
}

// ========== Initialize ==========
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Welcome to Kids JavaScript Journey! 🚀');
    console.log('Have fun learning to code! 😊');

    // Add dice roll transition
    const diceDisplay = document.getElementById('dice-display');
    if (diceDisplay) {
        diceDisplay.style.transition = 'transform 0.3s ease';
    }

    // Enable enter key for guessing game
    const guessInput = document.getElementById('guess-input');
    if (guessInput) {
        guessInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                checkGuess();
            }
        });
    }
});

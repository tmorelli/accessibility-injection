class RhythmGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.gameState = 'start';

        this.score = 0;
        this.misses = 0;
        this.round = 1;
        this.timeLeft = 30;
        this.maxMisses = 3;

        this.fallingObjects = [];
        this.gameSpeed = 1;
        this.spawnRate = 0.02;
        this.hitZoneY = this.canvas.height - 100;
        this.hitWindow = 50;

        this.keys = {
            left: false,
            right: false
        };

        this.leftHitZone = document.getElementById('leftHitZone');
        this.rightHitZone = document.getElementById('rightHitZone');

        this.colorBlindMode = false;
        this.personalizedAudio = false;
        this.hearingProfile = 'normal';

        this.colorSchemes = {
            normal: {
                primary: '#00ffff',
                hit: '#00ff00',
                miss: '#ff0000',
                perfect: '#ffff00'
            },
            colorBlind: {
                primary: '#ffffff',
                hit: '#0099ff',
                miss: '#ff6600',
                perfect: '#9900ff'
            }
        };

        this.audioProfiles = {
            normal: {
                hitFreq: 800,
                missFreq: 200,
                bgBaseFreqs: [523, 659, 784, 659],
                volumeMultiplier: 1.0
            },
            highFrequency: {
                hitFreq: 400,
                missFreq: 150,
                bgBaseFreqs: [262, 330, 392, 330],
                volumeMultiplier: 1.3
            },
            lowFrequency: {
                hitFreq: 1200,
                missFreq: 300,
                bgBaseFreqs: [784, 988, 1175, 988],
                volumeMultiplier: 1.2
            },
            balanced: {
                hitFreq: 600,
                missFreq: 250,
                bgBaseFreqs: [392, 494, 588, 494],
                volumeMultiplier: 1.1
            }
        };

        this.initializeAudio();
        this.initializeElements();
        this.setupEventListeners();
        this.gameLoop();
    }

    initializeAudio() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.bgMusicPlaying = false;
    }

    createTone(frequency, duration, volume = 0.1) {
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    playHitSound() {
        const profile = this.getCurrentAudioProfile();
        this.createTone(profile.hitFreq, 0.1, 0.2 * profile.volumeMultiplier);
    }

    playMissSound() {
        const profile = this.getCurrentAudioProfile();
        this.createTone(profile.missFreq, 0.3, 0.15 * profile.volumeMultiplier);
    }

    playGameOverSound() {
        setTimeout(() => this.createTone(150, 0.2), 0);
        setTimeout(() => this.createTone(120, 0.2), 200);
        setTimeout(() => this.createTone(100, 0.4), 400);
    }

    startBackgroundMusic() {
        if (this.bgMusicPlaying) return;
        this.bgMusicPlaying = true;
        this.playBackgroundLoop();
    }

    playBackgroundLoop() {
        if (!this.bgMusicPlaying || this.gameState !== 'playing') return;

        const profile = this.getCurrentAudioProfile();
        const beats = profile.bgBaseFreqs;
        let beatIndex = 0;

        const playBeat = () => {
            if (!this.bgMusicPlaying || this.gameState !== 'playing') return;
            this.createTone(beats[beatIndex], 0.2, 0.05 * profile.volumeMultiplier);
            beatIndex = (beatIndex + 1) % beats.length;
            setTimeout(playBeat, 500);
        };

        playBeat();
    }

    stopBackgroundMusic() {
        this.bgMusicPlaying = false;
    }

    initializeElements() {
        this.scoreElement = document.getElementById('score');
        this.missesElement = document.getElementById('misses');
        this.timerElement = document.getElementById('timer');
        this.roundElement = document.getElementById('round');
        this.startScreen = document.getElementById('startScreen');
        this.gameOverScreen = document.getElementById('gameOverScreen');
        this.finalScoreElement = document.getElementById('finalScore');
        this.roundsCompletedElement = document.getElementById('roundsCompleted');
        this.colorBlindModeCheckbox = document.getElementById('colorBlindMode');
        this.personalizedAudioCheckbox = document.getElementById('personalizedAudio');
        this.hearingProfileSelect = document.getElementById('hearingProfile');
        this.audioSettingsDiv = document.getElementById('audioSettings');
    }

    getCurrentColorScheme() {
        return this.colorBlindMode ? this.colorSchemes.colorBlind : this.colorSchemes.normal;
    }

    getCurrentAudioProfile() {
        return this.personalizedAudio ? this.audioProfiles[this.hearingProfile] : this.audioProfiles.normal;
    }

    setupEventListeners() {
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startGame();
        });

        document.getElementById('restartBtn').addEventListener('click', () => {
            this.resetGame();
            this.startGame();
        });

        document.addEventListener('keydown', (e) => {
            this.handleKeyDown(e);
        });

        document.addEventListener('keyup', (e) => {
            this.handleKeyUp(e);
        });

        this.personalizedAudioCheckbox.addEventListener('change', (e) => {
            this.audioSettingsDiv.style.display = e.target.checked ? 'block' : 'none';
        });
    }

    handleKeyDown(e) {
        if (this.gameState !== 'playing') return;

        switch(e.key.toLowerCase()) {
            case 'a':
            case 'arrowleft':
                if (!this.keys.left) {
                    this.keys.left = true;
                    this.leftHitZone.classList.add('active');
                    this.checkHit('left');
                }
                break;
            case 'd':
            case 'arrowright':
                if (!this.keys.right) {
                    this.keys.right = true;
                    this.rightHitZone.classList.add('active');
                    this.checkHit('right');
                }
                break;
        }
    }

    handleKeyUp(e) {
        switch(e.key.toLowerCase()) {
            case 'a':
            case 'arrowleft':
                this.keys.left = false;
                this.leftHitZone.classList.remove('active');
                break;
            case 'd':
            case 'arrowright':
                this.keys.right = false;
                this.rightHitZone.classList.remove('active');
                break;
        }
    }

    startGame() {
        this.colorBlindMode = this.colorBlindModeCheckbox.checked;
        this.personalizedAudio = this.personalizedAudioCheckbox.checked;
        this.hearingProfile = this.hearingProfileSelect.value;
        this.gameState = 'playing';
        this.startScreen.style.display = 'none';
        this.gameOverScreen.style.display = 'none';
        this.startTimer();
        this.startBackgroundMusic();
    }

    resetGame() {
        this.score = 0;
        this.misses = 0;
        this.round = 1;
        this.timeLeft = 30;
        this.fallingObjects = [];
        this.gameSpeed = 1;
        this.spawnRate = 0.02;
        this.updateUI();
    }

    startTimer() {
        this.timer = setInterval(() => {
            this.timeLeft--;
            this.updateUI();

            if (this.timeLeft <= 0) {
                this.nextRound();
            }
        }, 1000);
    }

    nextRound() {
        if (this.misses >= this.maxMisses) {
            this.gameOver();
            return;
        }

        this.round++;
        this.timeLeft = 30;
        this.misses = 0;
        this.gameSpeed *= 1.2;
        this.spawnRate += 0.005;
        this.updateUI();

        if (this.round > 10) {
            this.gameWin();
        }
    }

    gameOver() {
        this.gameState = 'gameOver';
        this.stopBackgroundMusic();
        this.playGameOverSound();
        clearInterval(this.timer);
        this.finalScoreElement.textContent = this.score;
        this.roundsCompletedElement.textContent = this.round - 1;
        this.gameOverScreen.style.display = 'block';
    }

    gameWin() {
        this.gameState = 'gameOver';
        clearInterval(this.timer);
        this.finalScoreElement.textContent = this.score;
        this.roundsCompletedElement.textContent = 'ALL ROUNDS!';
        this.gameOverScreen.querySelector('h2').textContent = 'You Win!';
        this.gameOverScreen.querySelector('h2').style.color = '#00ff00';
        this.gameOverScreen.style.display = 'block';
    }

    spawnObject() {
        if (Math.random() < this.spawnRate) {
            const side = Math.random() < 0.5 ? 'left' : 'right';
            const x = side === 'left' ? this.canvas.width * 0.25 : this.canvas.width * 0.75;

            this.fallingObjects.push({
                x: x,
                y: -20,
                side: side,
                speed: 2 * this.gameSpeed,
                hit: false,
                missed: false
            });
        }
    }

    updateObjects() {
        for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
            const obj = this.fallingObjects[i];
            obj.y += obj.speed;

            if (obj.y > this.canvas.height + 50) {
                if (!obj.hit && !obj.missed) {
                    this.misses++;
                    this.createMissEffect(obj.x);
                    this.playMissSound();
                    if (this.misses >= this.maxMisses) {
                        this.gameOver();
                        return;
                    }
                }
                this.fallingObjects.splice(i, 1);
            }
        }
    }

    checkHit(side) {
        for (let obj of this.fallingObjects) {
            if (obj.side === side && !obj.hit && !obj.missed) {
                const distance = Math.abs(obj.y - this.hitZoneY);
                if (distance < this.hitWindow) {
                    obj.hit = true;
                    this.score += Math.floor(100 - distance);
                    this.createHitEffect(obj.x);
                    this.playHitSound();
                    break;
                }
            }
        }
        this.updateUI();
    }

    createHitEffect(x) {
        const effect = document.createElement('div');
        effect.className = 'hit-effect';
        effect.style.left = (x - 50) + 'px';
        effect.style.top = (this.hitZoneY - 50) + 'px';
        document.body.appendChild(effect);

        setTimeout(() => {
            document.body.removeChild(effect);
        }, 300);
    }

    createMissEffect(x) {
        const effect = document.createElement('div');
        effect.className = 'miss-effect';
        effect.style.left = (x - 50) + 'px';
        effect.style.top = (this.hitZoneY - 50) + 'px';
        document.body.appendChild(effect);

        setTimeout(() => {
            document.body.removeChild(effect);
        }, 500);
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const colors = this.getCurrentColorScheme();

        this.ctx.strokeStyle = colors.primary;
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.hitZoneY);
        this.ctx.lineTo(this.canvas.width, this.hitZoneY);
        this.ctx.stroke();
        this.ctx.setLineDash([]);

        for (let obj of this.fallingObjects) {
            if (obj.hit) {
                this.ctx.fillStyle = colors.hit;
                this.ctx.shadowColor = colors.hit;
                this.ctx.shadowBlur = 20;
            } else if (obj.missed) {
                this.ctx.fillStyle = colors.miss;
                this.ctx.shadowColor = colors.miss;
                this.ctx.shadowBlur = 20;
            } else {
                const distance = Math.abs(obj.y - this.hitZoneY);
                if (distance < this.hitWindow) {
                    this.ctx.fillStyle = colors.perfect;
                    this.ctx.shadowColor = colors.perfect;
                    this.ctx.shadowBlur = 15;
                } else {
                    this.ctx.fillStyle = colors.primary;
                    this.ctx.shadowColor = colors.primary;
                    this.ctx.shadowBlur = 10;
                }
            }

            this.ctx.beginPath();
            this.ctx.arc(obj.x, obj.y, 15, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        }
    }

    updateUI() {
        this.scoreElement.textContent = this.score;
        this.missesElement.textContent = this.misses;
        this.timerElement.textContent = this.timeLeft;
        this.roundElement.textContent = this.round;
    }

    gameLoop() {
        if (this.gameState === 'playing') {
            this.spawnObject();
            this.updateObjects();
            this.render();
        }
        requestAnimationFrame(() => this.gameLoop());
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new RhythmGame();
});
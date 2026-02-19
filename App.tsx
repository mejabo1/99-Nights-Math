import React, { useState, useEffect } from 'react';
import { Flame, Moon, Skull, Zap, Play, RotateCcw, Sun, Heart, Wind, ChevronsRight, AlertTriangle, Ghost, Shield, Sparkles, CloudFog, Eye, Rabbit, Bird, PawPrint, Swords, Activity, Hammer, User, Plus, ShieldCheck, Axe, Stethoscope, Users, BookOpen, Wand2, X, Search, Baby, Clock, FlaskConical, Crosshair, RefreshCw, HelpCircle, Info } from 'lucide-react';

import { generateQuestion } from './utils/mathGen';
import { ProgressBar } from './components/ProgressBar';
import { Button } from './components/Button';
import { GameState, Question, QuestionCategory, Wisp, Bot, BotRole } from './types';

// Game Constants
const NIGHT_DURATION = 45; // Seconds
const INITIAL_FIRE = 100;
const INITIAL_HEALTH = 100;
const INITIAL_ENERGY = 100;
const ENERGY_COST_SOLVE = 10;
const REST_ENERGY_GAIN = 25;
const REST_FIRE_COST = 10;
const FIRE_BOOST_AMOUNT = 30;

// New Action Constants
const FORTIFY_COST_ENERGY = 20;
const FORTIFY_DURATION = 10;
const HEAL_COST_ENERGY = 20;
const HEAL_COST_FIRE = 10;
const HEAL_AMOUNT = 15;
const FLARE_COST_FIRE = 20;
const FLARE_PUSHBACK = 15;
const SEARCH_COST_ENERGY = 30;
const RESCUE_GOAL = 100; // Points needed to find one child

// Bot Constants
const MAX_BOTS = 4;
const COST_SCOUT_ENERGY = 40;
const COST_GUARD_FIRE = 40;
const COST_HEALER_ENERGY = 50;
const COST_SCHOLAR_FIRE = 30;
const COST_MYSTIC_FIRE = 40;
const COST_TRAPPER_ENERGY = 35;
const COST_ALCHEMIST_FIRE = 50;
const REROLL_COST = 5;

const SURVIVOR_NAMES = ["Rook", "Ash", "Gale", "Flint", "Ivy", "Dawn", "Cliff", "River", "Slate", "Terra", "Nova", "Sage", "Bramble", "Finch", "Oren", "Luna", "Jett"];
const CHILD_NAMES = ["Hope", "Leo", "Mia", "Sam"];

// Scoring/Difficulty Constants
const FIRE_DECAY_BASE = 2.0; 
const ENEMY_SPEED_BASE = 2.5; 

// Rewards
const WOOD_GATHER_FIRE = 10;
const SOLVE_REWARD_FIRE = 12;
const SOLVE_REWARD_ABILITY = 20;
const SOLVE_ENEMY_PUSHBACK = 15;
const WRONG_FIRE_PENALTY = 10;
const WRONG_ENEMY_PENALTY = 10;

// Wisp Constants
const WISP_DAMAGE_FIRE = 5;
const WISP_DAMAGE_HEALTH = 5;
const WISP_REWARD_CHARGE = 5;
const WISP_LIFESPAN = 4; // seconds

const App: React.FC = () => {
  // Helper to get random shop
  const generateShop = (): BotRole[] => {
    const pool: BotRole[] = ['SCOUT', 'GUARD', 'HEALER', 'SCHOLAR', 'MYSTIC', 'TRAPPER', 'ALCHEMIST'];
    // Shuffle and pick 3
    return pool.sort(() => 0.5 - Math.random()).slice(0, 3);
  };

  // --- State ---
  const [gameState, setGameState] = useState<GameState>({
    phase: 'NIGHT',
    night: 1,
    fire: INITIAL_FIRE,
    health: INITIAL_HEALTH,
    energy: INITIAL_ENERGY,
    enemyDistance: 0,
    abilityCharge: 0,
    timeLeft: NIGHT_DURATION,
    isPlaying: false,
    gameOver: false,
    gameOverReason: '',
    combo: 0,
    activeEvent: 'NONE',
    eventTimer: 0,
    wisps: [],
    fortifyActive: false,
    fortifyTimer: 0,
    bots: [],
    shopOfferings: [],
    rescueProgress: 0,
    childrenFound: 0
  });

  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [lastActionFeedback, setLastActionFeedback] = useState<{msg: string, type: 'good' | 'bad' | 'neutral'} | null>(null);
  const [feedbackTimer, setFeedbackTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [questionContext, setQuestionContext] = useState<'GATHER' | 'SOLVE' | 'CHALLENGE'>('SOLVE');
  
  // Tutorial State
  const [showTutorial, setShowTutorial] = useState(false);
  
  // Visual Shake State
  const [shakeScreen, setShakeScreen] = useState(false);

  // Derived State for UI
  const isFull = gameState.bots.length >= MAX_BOTS;

  const getCost = (role: BotRole) => {
      switch(role) {
          case 'SCOUT': return { type: 'NRG', val: COST_SCOUT_ENERGY };
          case 'GUARD': return { type: 'Fire', val: COST_GUARD_FIRE };
          case 'HEALER': return { type: 'NRG', val: COST_HEALER_ENERGY };
          case 'SCHOLAR': return { type: 'Fire', val: COST_SCHOLAR_FIRE };
          case 'MYSTIC': return { type: 'Fire', val: COST_MYSTIC_FIRE };
          case 'TRAPPER': return { type: 'NRG', val: COST_TRAPPER_ENERGY };
          case 'ALCHEMIST': return { type: 'Fire', val: COST_ALCHEMIST_FIRE };
          default: return { type: '?', val: 0 };
      }
  };

  const getRoleDetails = (role: BotRole) => {
    switch(role) {
      case 'SCOUT': return { effect: "+3 Fire & Search", interval: "6s", desc: "Gathers & Finds" };
      case 'GUARD': return { effect: "+4 Pushback", interval: "5s", desc: "Defends Camp" };
      case 'HEALER': return { effect: "+5 Health", interval: "10s", desc: "Heals Wounds" };
      case 'SCHOLAR': return { effect: "+5 Energy", interval: "8s", desc: "Restores Mind" };
      case 'MYSTIC': return { effect: "+5 Charge", interval: "7s", desc: "Charges Ability" };
      case 'TRAPPER': return { effect: "+8 Pushback", interval: "12s", desc: "Sets Traps" };
      case 'ALCHEMIST': return { effect: "+10 NRG / +5 Fire", interval: "15s", desc: "Transmutes" };
      default: return { effect: "", interval: "", desc: "" };
    }
  };

  const canAfford = (role: BotRole) => {
      const cost = getCost(role);
      if (cost.type === 'NRG') return gameState.energy >= cost.val;
      if (cost.type === 'Fire') return gameState.fire >= cost.val;
      return false;
  };

  // --- Game Loop ---
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    if (gameState.isPlaying && !gameState.gameOver && gameState.phase === 'NIGHT') {
      interval = setInterval(() => {
        setGameState(prev => {
          // Difficulty Scaling
          const diffMult = 0.6 + (prev.night - 1) * 0.2;
          
          // 1. Time
          const newTime = prev.timeLeft - 1;
          
          // 2. Fortify Timer
          let currentFortifyTimer = prev.fortifyTimer;
          let isFortified = prev.fortifyActive;

          if (isFortified) {
              currentFortifyTimer--;
              if (currentFortifyTimer <= 0) {
                  isFortified = false;
              }
          }

          // 3. Bot Logic
          let botFireGain = 0;
          let botHealthGain = 0;
          let botPushback = 0;
          let botEnergyGain = 0;
          let botChargeGain = 0;
          let botRescueGain = 0;

          const updatedBots = prev.bots.map(bot => {
            let newTimer = bot.timer - 1;
            if (newTimer <= 0) {
              // Trigger Bot Action
              if (bot.role === 'SCOUT') {
                  botFireGain += 3; 
                  botRescueGain += 1;
              }
              if (bot.role === 'GUARD') botPushback += 4;
              if (bot.role === 'HEALER') botHealthGain += 5;
              if (bot.role === 'SCHOLAR') botEnergyGain += 5;
              if (bot.role === 'MYSTIC') botChargeGain += 5;
              if (bot.role === 'TRAPPER') botPushback += 8;
              if (bot.role === 'ALCHEMIST') {
                  botEnergyGain += 10;
                  botFireGain += 5;
              }
              newTimer = bot.maxTimer;
            }
            return { ...bot, timer: newTimer };
          });

          // 4. Rescue Logic
          let currentRescueProgress = prev.rescueProgress + botRescueGain;
          let currentChildrenFound = prev.childrenFound;
          
          if (currentRescueProgress >= RESCUE_GOAL && currentChildrenFound < 4) {
              currentRescueProgress = 0; // Reset progress
              currentChildrenFound += 1;
          } else if (currentChildrenFound >= 4) {
              currentRescueProgress = 100; // Cap at max
          }

          // Child Passive Buffs (Per Second Effect - Trickle)
          let childBuffFire = currentChildrenFound >= 1 ? 0.2 : 0;
          let childBuffHealth = currentChildrenFound >= 2 ? 0.2 : 0;
          let childBuffEnergy = currentChildrenFound >= 3 ? 0.2 : 0;
          let childBuffCharge = currentChildrenFound >= 4 ? 0.2 : 0;

          // 5. Event System
          let currentEvent = prev.activeEvent;
          let currentEventTimer = prev.eventTimer;
          let healthImpact = 0;
          let fireImpact = 0;
          
          const timeSinceStart = NIGHT_DURATION - newTime;
          const difficultyTier = Math.floor((prev.night - 1) / 5);
          const eventSpawnRate = 0.05 + (difficultyTier * 0.02);

          if (currentEvent === 'NONE' && timeSinceStart > 10 && newTime > 5 && Math.random() < eventSpawnRate) { 
             const rand = Math.random();
             const canSpawnDeer = prev.night >= 10;
             const canSpawnAlpha = prev.night >= 8;
             const canSpawnBear = prev.night >= 4;
             
             if (canSpawnDeer && rand > 0.95) {
                 currentEvent = 'DEER';
                 currentEventTimer = 15;
             } else if (canSpawnAlpha && rand > 0.85) {
                 currentEvent = 'ALPHA_WOLF';
                 currentEventTimer = 12;
             } else if (canSpawnBear && rand > 0.75) {
                 currentEvent = 'BEAR';
                 currentEventTimer = 10;
             } else {
                 const pool = ['WOLF', 'RAM', 'BUNNY', 'OWL', 'WIND', 'RUSH', 'FOG'];
                 const pick = pool[Math.floor(Math.random() * pool.length)];
                 currentEvent = pick as any;
                 
                 if (pick === 'RAM') currentEventTimer = 8;
                 else if (pick === 'BUNNY') currentEventTimer = 10;
                 else currentEventTimer = 10;
             }
          }
          
          if (currentEvent !== 'NONE') {
            currentEventTimer--;
            if (currentEvent === 'RAM' && currentEventTimer <= 0) {
                healthImpact += 20;
                fireImpact += 20;
            }
            if (currentEventTimer <= 0) {
              currentEvent = 'NONE';
            }
          }

          // 6. Fire Decay
          let fireLoss = FIRE_DECAY_BASE * diffMult;
          if (currentEvent === 'WIND') fireLoss *= 2.5;
          if (currentEvent === 'DEER') fireLoss *= 4.0;
          if (currentEvent === 'BUNNY') fireLoss += 2.0; 
          
          const newFire = prev.fire - fireLoss - fireImpact + botFireGain + childBuffFire;

          // 7. Enemy Advance
          let enemyGain = ENEMY_SPEED_BASE * diffMult;
          if (currentEvent === 'RUSH') enemyGain *= 2.5;
          if (currentEvent === 'DEER') enemyGain *= 3.0;
          if (currentEvent === 'WOLF') enemyGain *= 2.0;
          if (currentEvent === 'ALPHA_WOLF') enemyGain *= 3.5;
          if (isFortified) enemyGain *= 0.5;
          
          const newEnemyDist = Math.max(0, prev.enemyDistance + enemyGain - botPushback);

          // 8. Drains
          let energyDrain = 0;
          if (currentEvent === 'OWL') energyDrain = 3.0; 
          if (currentEvent === 'BEAR') healthImpact += 1.5; 

          // 9. Wisps
          let currentWisps = [...prev.wisps];
          let wispHealthPenalty = 0;
          let wispFirePenalty = 0;
          currentWisps = currentWisps.map(w => ({...w, life: w.life - 1}));
          
          const expiredWisps = currentWisps.filter(w => w.life <= 0);
          const activeWisps = currentWisps.filter(w => w.life > 0);
          
          if (expiredWisps.length > 0) {
            wispHealthPenalty = expiredWisps.length * WISP_DAMAGE_HEALTH;
            wispFirePenalty = expiredWisps.length * WISP_DAMAGE_FIRE;
          }

          let baseSpawnRate = prev.night === 1 ? 0.05 : 0.15;
          let wispSpawnRate = baseSpawnRate + (prev.night * 0.02);
          let maxWisps = 3;
          if (currentEvent === 'FOG') {
            wispSpawnRate *= 3.0;
            maxWisps = 5;
          }
          if (Math.random() < wispSpawnRate && activeWisps.length < maxWisps) {
             activeWisps.push({
               id: Math.random().toString(36).substr(2, 9),
               top: Math.floor(Math.random() * 80) + 10, 
               left: Math.floor(Math.random() * 80) + 10,
               life: WISP_LIFESPAN
             });
          }

          // Night Over
          if (newTime <= 0) {
            return {
              ...prev,
              phase: 'DAWN',
              timeLeft: 0,
              enemyDistance: 0, 
              fire: Math.min(100, newFire + 10 - wispFirePenalty),
              activeEvent: 'NONE',
              eventTimer: 0,
              combo: 0,
              wisps: [], 
              health: Math.max(0, prev.health - healthImpact - wispHealthPenalty + botHealthGain + childBuffHealth),
              energy: Math.min(100, prev.energy + botEnergyGain + childBuffEnergy),
              abilityCharge: Math.min(100, prev.abilityCharge + botChargeGain + childBuffCharge),
              fortifyActive: false,
              bots: updatedBots,
              rescueProgress: currentRescueProgress,
              childrenFound: currentChildrenFound
            };
          }

          const finalFire = Math.max(0, newFire - wispFirePenalty);
          const finalHealth = Math.min(100, Math.max(0, prev.health - healthImpact - wispHealthPenalty + botHealthGain + childBuffHealth));
          const finalEnergy = Math.min(100, Math.max(0, prev.energy - energyDrain + botEnergyGain + childBuffEnergy));
          const finalCharge = Math.min(100, prev.abilityCharge + botChargeGain + childBuffCharge);

          // Game Over Checks
          if (finalFire <= 0) {
            return { ...prev, fire: 0, gameOver: true, gameOverReason: "The fire went out. The wilderness consumed you." };
          }
          if (finalHealth <= 0) {
             let reason = "You succumbed to the shadows.";
             if (currentEvent === 'BEAR') reason = "Mauled by a Bear.";
             if (currentEvent === 'RAM') reason = "Battered by a Ram.";
             return { ...prev, health: 0, gameOver: true, gameOverReason: reason };
          }
          if (newEnemyDist >= 100) {
            return { ...prev, enemyDistance: 100, gameOver: true, gameOverReason: "The creatures reached the camp." };
          }

          return {
            ...prev,
            timeLeft: newTime,
            fire: finalFire,
            health: finalHealth,
            energy: finalEnergy,
            enemyDistance: newEnemyDist,
            abilityCharge: finalCharge,
            activeEvent: currentEvent,
            eventTimer: currentEventTimer,
            wisps: activeWisps,
            fortifyActive: isFortified,
            fortifyTimer: currentFortifyTimer,
            bots: updatedBots,
            rescueProgress: currentRescueProgress,
            childrenFound: currentChildrenFound
          };
        });
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [gameState.isPlaying, gameState.gameOver, gameState.phase, gameState.night]);

  // Effect to show toast when a child is found (detected via state change)
  useEffect(() => {
    if (gameState.childrenFound > 0 && gameState.rescueProgress === 0) {
        // Simple logic handled in action handler, this is backup
    }
  }, [gameState.childrenFound]);

  // --- Handlers ---

  const triggerShake = () => {
    setShakeScreen(true);
    setTimeout(() => setShakeScreen(false), 500);
  };

  const showFeedback = (msg: string, type: 'good' | 'bad' | 'neutral') => {
    if (feedbackTimer) clearTimeout(feedbackTimer);
    setLastActionFeedback({ msg, type });
    const timer = setTimeout(() => setLastActionFeedback(null), 2000);
    setFeedbackTimer(timer);
  };

  const startGame = () => {
    setGameState({
      phase: 'NIGHT',
      night: 1,
      fire: INITIAL_FIRE,
      health: INITIAL_HEALTH,
      energy: INITIAL_ENERGY,
      enemyDistance: 0,
      abilityCharge: 0,
      timeLeft: NIGHT_DURATION,
      isPlaying: true,
      gameOver: false,
      gameOverReason: '',
      combo: 0,
      activeEvent: 'NONE',
      eventTimer: 0,
      wisps: [],
      fortifyActive: false,
      fortifyTimer: 0,
      bots: [],
      shopOfferings: generateShop(),
      rescueProgress: 0,
      childrenFound: 0
    });
    setShowTutorial(false);
    generateNewQuestion('SOLVE');
  };
  
  const startGameFromTutorial = () => {
      setShowTutorial(false);
      startGame();
  };

  const startNextNight = () => {
    setGameState(prev => ({
      ...prev,
      phase: 'NIGHT',
      night: prev.night + 1,
      timeLeft: NIGHT_DURATION,
      enemyDistance: 0,
      combo: 0,
      activeEvent: 'NONE',
      eventTimer: 0,
      wisps: [],
      fortifyActive: false,
      fortifyTimer: 0,
      shopOfferings: generateShop() // Refresh shop at dawn
    }));
    generateNewQuestion('SOLVE');
    showFeedback(`Night ${gameState.night + 1} Begins! Shop Refreshed.`, 'neutral');
  };

  const handleRecruit = (role: BotRole) => {
    // Check Limits
    if (gameState.bots.length >= MAX_BOTS) {
        showFeedback("Camp is full! Dismiss a survivor first.", 'bad');
        triggerShake();
        return;
    }

    const cost = getCost(role);

    // Cost Check
    if (cost.type === 'NRG' && gameState.energy < cost.val) {
        showFeedback("Not enough Energy!", 'bad');
        triggerShake();
        return;
    }
    if (cost.type === 'Fire' && gameState.fire < cost.val) {
        showFeedback("Not enough Fire!", 'bad');
        triggerShake();
        return;
    }

    const randomName = SURVIVOR_NAMES[Math.floor(Math.random() * SURVIVOR_NAMES.length)];
    let newBot: Bot;

    switch(role) {
        case 'SCOUT': 
            newBot = { id: Math.random().toString(), role: 'SCOUT', name: randomName, timer: 6, maxTimer: 6 };
            break;
        case 'GUARD':
            newBot = { id: Math.random().toString(), role: 'GUARD', name: randomName, timer: 5, maxTimer: 5 };
            break;
        case 'HEALER':
            newBot = { id: Math.random().toString(), role: 'HEALER', name: randomName, timer: 10, maxTimer: 10 };
            break;
        case 'SCHOLAR':
            newBot = { id: Math.random().toString(), role: 'SCHOLAR', name: randomName, timer: 8, maxTimer: 8 };
            break;
        case 'MYSTIC':
            newBot = { id: Math.random().toString(), role: 'MYSTIC', name: randomName, timer: 7, maxTimer: 7 };
            break;
        case 'TRAPPER':
            newBot = { id: Math.random().toString(), role: 'TRAPPER', name: randomName, timer: 12, maxTimer: 12 };
            break;
        case 'ALCHEMIST':
            newBot = { id: Math.random().toString(), role: 'ALCHEMIST', name: randomName, timer: 15, maxTimer: 15 };
            break;
        default:
            return;
    }

    setGameState(prev => {
        // Need to remove ONLY the clicked instance of this role
        // Finding the index of the first occurrence of this role is not enough if we want to remove specific slot
        // BUT, handleRecruit just takes 'role'. We should ideally pass index. 
        // For now, let's remove the first match from shop offerings.
        const newOfferings = [...prev.shopOfferings];
        const idx = newOfferings.indexOf(role);
        if (idx > -1) newOfferings.splice(idx, 1);

        return {
            ...prev,
            energy: cost.type === 'NRG' ? prev.energy - cost.val : prev.energy,
            fire: cost.type === 'Fire' ? prev.fire - cost.val : prev.fire,
            bots: [...prev.bots, newBot],
            shopOfferings: newOfferings
        };
    });

    showFeedback(`Recruited ${randomName} the ${role.toLowerCase()}!`, 'good');
  };

  const handleRerollOffer = (index: number) => {
      if (gameState.energy < REROLL_COST) {
          showFeedback("Not enough Energy to reroll!", 'bad');
          triggerShake();
          return;
      }
      
      const pool: BotRole[] = ['SCOUT', 'GUARD', 'HEALER', 'SCHOLAR', 'MYSTIC', 'TRAPPER', 'ALCHEMIST'];
      const currentRole = gameState.shopOfferings[index];
      // Try to get a different role if possible
      let newRole = pool[Math.floor(Math.random() * pool.length)];
      let attempts = 0;
      while (newRole === currentRole && attempts < 5) {
          newRole = pool[Math.floor(Math.random() * pool.length)];
          attempts++;
      }

      setGameState(prev => {
          const newOfferings = [...prev.shopOfferings];
          newOfferings[index] = newRole;
          return {
              ...prev,
              energy: prev.energy - REROLL_COST,
              shopOfferings: newOfferings
          };
      });
  };

  const handleDismiss = (botId: string, botName: string) => {
      setGameState(prev => ({
          ...prev,
          bots: prev.bots.filter(b => b.id !== botId)
      }));
      showFeedback(`Dismissed ${botName}.`, 'neutral');
  };

  const handleSearch = () => {
    if (gameState.energy < SEARCH_COST_ENERGY) {
        showFeedback("Too exhausted to search!", 'bad');
        triggerShake();
        return;
    }
    if (gameState.childrenFound >= 4) {
        showFeedback("All children found!", 'good');
        return;
    }

    // Yields 4-8 progress
    const progressGain = Math.floor(Math.random() * 5) + 4;

    setGameState(prev => {
        let newProgress = prev.rescueProgress + progressGain;
        let newFound = prev.childrenFound;
        let foundEvent = false;

        if (newProgress >= RESCUE_GOAL) {
            newProgress = 0;
            newFound += 1;
            foundEvent = true;
        }

        if (foundEvent) {
             setTimeout(() => showFeedback(`FOUND ${CHILD_NAMES[newFound-1].toUpperCase()}!`, 'good'), 100);
        } else {
             showFeedback(`Search: +${progressGain} Clues`, 'neutral');
        }

        return {
            ...prev,
            energy: prev.energy - SEARCH_COST_ENERGY,
            rescueProgress: newProgress,
            childrenFound: newFound
        };
    });
  };

  const handleWispClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); 
    setGameState(prev => ({
      ...prev,
      wisps: prev.wisps.filter(w => w.id !== id),
      abilityCharge: Math.min(100, prev.abilityCharge + WISP_REWARD_CHARGE)
    }));
  };

  const generateNewQuestion = (actionType: 'GATHER' | 'SOLVE') => {
    if (actionType === 'GATHER') {
      setCurrentQuestion(generateQuestion(QuestionCategory.SIMPLE_ADD));
    } else {
      setCurrentQuestion(generateQuestion());
    }
  };

  const handleAnswer = (answerIndex: number) => {
    if (!currentQuestion || gameState.gameOver || gameState.phase === 'DAWN') return;

    const isCorrect = answerIndex === currentQuestion.correctAnswerIndex;

    if (isCorrect) {
      handleCorrectAnswer();
    } else {
      handleWrongAnswer();
    }
  };

  const handleCorrectAnswer = () => {
    let fireGain = 0;
    let pushback = 0;
    let abilityGain = 0;
    const comboMult = 1 + (gameState.combo * 0.1); 

    if (questionContext === 'GATHER') {
      fireGain = WOOD_GATHER_FIRE * comboMult;
      showFeedback(`Wood Gathered!`, 'good');
    } else if (questionContext === 'SOLVE') {
      fireGain = SOLVE_REWARD_FIRE * comboMult;
      pushback = SOLVE_ENEMY_PUSHBACK * comboMult;
      abilityGain = SOLVE_REWARD_ABILITY;
      showFeedback(`Correct! x${comboMult.toFixed(1)} Combo`, 'good');
    } else if (questionContext === 'CHALLENGE') {
      fireGain = SOLVE_REWARD_FIRE * 1.5 * comboMult;
      pushback = SOLVE_ENEMY_PUSHBACK * 1.5 * comboMult;
      abilityGain = SOLVE_REWARD_ABILITY * 2;
      showFeedback(`CRITICAL! x${comboMult.toFixed(1)} Combo`, 'good');
    }

    setGameState(prev => {
        let newEvent = prev.activeEvent;
        let newTimer = prev.eventTimer;
        let feedbackOverride = null;

        if (['DEER', 'BUNNY', 'WOLF', 'ALPHA_WOLF', 'BEAR', 'RAM', 'OWL'].includes(prev.activeEvent)) {
            const banished = prev.activeEvent;
            newEvent = 'NONE';
            newTimer = 0;
            if (banished === 'DEER') {
                fireGain += 30;
                pushback += 30;
                feedbackOverride = "EVIL DEER BANISHED!";
            } else if (banished === 'ALPHA_WOLF') {
                pushback += 20;
                feedbackOverride = "ALPHA WOLF DEFEATED!";
            } else if (banished === 'RAM') {
                pushback += 15;
                feedbackOverride = "RAM STOPPED!";
            } else if (banished === 'BEAR') {
                fireGain += 10;
                feedbackOverride = "BEAR SCARED OFF!";
            } else {
                feedbackOverride = `${banished} DRIVEN AWAY!`;
            }
        }

        if (feedbackOverride) {
             showFeedback(feedbackOverride, 'good');
        }

        return {
            ...prev,
            fire: Math.min(100, prev.fire + fireGain),
            enemyDistance: Math.max(0, prev.enemyDistance - pushback),
            abilityCharge: Math.min(100, prev.abilityCharge + abilityGain),
            combo: Math.min(10, prev.combo + 1),
            activeEvent: newEvent as any,
            eventTimer: newTimer
        };
    });
    
    setQuestionContext('SOLVE');
    generateNewQuestion('SOLVE');
  };

  const handleWrongAnswer = () => {
    triggerShake();
    if (gameState.activeEvent === 'DEER') {
         showFeedback("THE DEER DRAINS YOU!", 'bad');
    } else if (gameState.activeEvent === 'RAM') {
         showFeedback("RAM CHARGES CLOSER!", 'bad');
    } else {
         showFeedback("Miss! Combo Broken.", 'bad');
    }

    setGameState(prev => ({
      ...prev,
      fire: Math.max(0, prev.fire - (prev.activeEvent === 'DEER' ? WRONG_FIRE_PENALTY * 2 : WRONG_FIRE_PENALTY)),
      enemyDistance: Math.min(100, prev.enemyDistance + (prev.activeEvent === 'DEER' ? WRONG_ENEMY_PENALTY * 2 : WRONG_ENEMY_PENALTY)),
      combo: 0 
    }));
    setQuestionContext('SOLVE');
    generateNewQuestion('SOLVE');
  };

  const handleGatherWood = () => {
    setQuestionContext('GATHER');
    setCurrentQuestion(generateQuestion(QuestionCategory.SIMPLE_ADD));
    showFeedback("Task: Combine Terms", 'neutral');
  };

  const handleSolveProblem = () => {
    if (gameState.energy < ENERGY_COST_SOLVE) {
      triggerShake();
      showFeedback("Exhausted! Rest needed.", 'bad');
      return;
    }
    setGameState(prev => ({ ...prev, energy: prev.energy - ENERGY_COST_SOLVE }));
    setQuestionContext('SOLVE');
    setCurrentQuestion(generateQuestion()); 
    showFeedback("Task: Combine Terms", 'neutral');
  };

  const handleChallengeProblem = () => {
    if (gameState.energy < ENERGY_COST_SOLVE) {
      triggerShake();
      showFeedback("Exhausted! Rest needed.", 'bad');
      return;
    }
    setGameState(prev => ({ ...prev, energy: prev.energy - ENERGY_COST_SOLVE }));
    setQuestionContext('CHALLENGE');
    setCurrentQuestion(generateQuestion()); 
    showFeedback("CHALLENGE: Don't miss!", 'neutral');
  };

  const handleRest = () => {
    if (gameState.fire < REST_FIRE_COST) {
      triggerShake();
      showFeedback("Too dark to rest!", 'bad');
      return;
    }
    setGameState(prev => ({
      ...prev,
      fire: prev.fire - REST_FIRE_COST,
      energy: Math.min(100, prev.energy + REST_ENERGY_GAIN)
    }));
    showFeedback("Rested. +Energy -Fire", 'neutral');
  };

  const handleFortify = () => {
    if (gameState.energy < FORTIFY_COST_ENERGY) {
         triggerShake();
         showFeedback("Not enough Energy!", 'bad');
         return;
    }
    setGameState(prev => ({
        ...prev,
        energy: prev.energy - FORTIFY_COST_ENERGY,
        fortifyActive: true,
        fortifyTimer: FORTIFY_DURATION
    }));
    showFeedback("Defenses Fortified! (10s)", 'good');
  };

  const handleHeal = () => {
    if (gameState.energy < HEAL_COST_ENERGY || gameState.fire < HEAL_COST_FIRE) {
         triggerShake();
         showFeedback("Need Energy & Fire to heal!", 'bad');
         return;
    }
    setGameState(prev => ({
        ...prev,
        energy: prev.energy - HEAL_COST_ENERGY,
        fire: prev.fire - HEAL_COST_FIRE,
        health: Math.min(100, prev.health + HEAL_AMOUNT)
    }));
    showFeedback("Wounds Bandaged.", 'good');
  };

  const handleFlare = () => {
    if (gameState.fire < FLARE_COST_FIRE) {
         triggerShake();
         showFeedback("Not enough Fire!", 'bad');
         return;
    }
    setGameState(prev => ({
        ...prev,
        fire: prev.fire - FLARE_COST_FIRE,
        enemyDistance: Math.max(0, prev.enemyDistance - FLARE_PUSHBACK)
    }));
    showFeedback("FLARE! Enemies pushed back.", 'good');
  };

  const handleAbility = () => {
    if (gameState.abilityCharge < 100) return;
    setGameState(prev => ({
      ...prev,
      fire: Math.min(100, prev.fire + FIRE_BOOST_AMOUNT),
      abilityCharge: 0,
      enemyDistance: Math.max(0, prev.enemyDistance - 20) 
    }));
    showFeedback("INFERNO! +Fire +Pushback", 'good');
  };

  const handleDawnAction = (action: 'FIRE' | 'HEAL' | 'CHARGE') => {
    setGameState(prev => {
      let updates = {};
      if (action === 'FIRE') updates = { fire: Math.min(100, prev.fire + 50) };
      if (action === 'HEAL') updates = { health: Math.min(100, prev.health + 20), energy: Math.min(100, prev.energy + 60) };
      if (action === 'CHARGE') updates = { abilityCharge: 100 }; 
      
      return { ...prev, ...updates };
    });
    startNextNight();
  };

  // --- Render Helpers ---

  // TUTORIAL OVERLAY COMPONENT
  const TutorialOverlay = () => (
      <div className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4 animate-fade-in">
        <div className="bg-gray-800 w-full max-w-5xl h-[90vh] rounded-2xl border-2 border-blue-500/50 flex flex-col overflow-hidden relative shadow-2xl">
            {/* Header */}
            <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-gray-900/50">
                <div className="flex items-center gap-2">
                    <Info size={28} className="text-blue-400" />
                    <h2 className="text-2xl md:text-3xl font-bold text-white">Survival Guide</h2>
                </div>
                <button onClick={() => setShowTutorial(false)} className="text-gray-400 hover:text-white p-2 hover:bg-gray-700 rounded-full transition-colors"><X size={28}/></button>
            </div>
            
            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8">
                {/* Intro */}
                <section className="text-center bg-gray-900/40 p-6 rounded-xl border border-gray-700">
                    <p className="text-lg md:text-xl text-gray-300 leading-relaxed">
                        You are stranded in the wilderness. <br/>
                        <span className="text-orange-400 font-bold">Fire</span> is life. 
                        <span className="text-blue-400 font-bold"> Math</span> is your weapon.
                        <br/>
                        Survive as many nights as possible.
                    </p>
                </section>

                {/* 3 Panels Explanation */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Camp */}
                    <div className="bg-gray-700/20 p-5 rounded-xl border border-gray-600 hover:border-orange-500/50 transition-colors">
                        <div className="flex items-center gap-3 mb-3 text-orange-400 border-b border-gray-600 pb-2">
                            <Flame size={24} />
                            <h3 className="text-xl font-bold">1. The Camp (Left)</h3>
                        </div>
                        <ul className="space-y-3 text-sm text-gray-300">
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-orange-500 rounded-full"/> <span><strong>Fire:</strong> Dies over time. If it hits 0, Game Over. Stoke it often!</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-green-500 rounded-full"/> <span><strong>Health:</strong> You lose health from attacks or hunger. Heal to stay alive.</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-blue-500 rounded-full"/> <span><strong>Energy:</strong> Actions cost Energy. Rest to regain it (but it costs Fire).</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-purple-500 rounded-full"/> <span><strong>Survivors:</strong> Recruit bots to automate gathering, healing, and defense!</span></li>
                        </ul>
                    </div>

                    {/* Actions */}
                    <div className="bg-gray-700/20 p-5 rounded-xl border border-gray-600 hover:border-blue-500/50 transition-colors">
                        <div className="flex items-center gap-3 mb-3 text-blue-400 border-b border-gray-600 pb-2">
                            <Zap size={24} />
                            <h3 className="text-xl font-bold">2. Actions (Center)</h3>
                        </div>
                        <p className="text-sm text-gray-400 mb-3 italic">
                            Combine Like Terms to perform actions.
                        </p>
                        <ul className="space-y-3 text-sm text-gray-300">
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-white rounded-full"/> <span><strong>Solve:</strong> Standard action. Costs Energy. Rewards Fire & pushes enemies.</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-yellow-500 rounded-full"/> <span><strong>Challenge:</strong> Harder math, bigger rewards.</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-red-500 rounded-full"/> <span><strong>Combos:</strong> Answer correctly in a row to multiply your gains!</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-pink-400 rounded-full"/> <span><strong>Search:</strong> Spend Energy to find lost children for permanent buffs.</span></li>
                        </ul>
                    </div>

                    {/* Threat */}
                    <div className="bg-gray-700/20 p-5 rounded-xl border border-gray-600 hover:border-red-500/50 transition-colors">
                        <div className="flex items-center gap-3 mb-3 text-red-500 border-b border-gray-600 pb-2">
                            <Skull size={24} />
                            <h3 className="text-xl font-bold">3. Threat (Right)</h3>
                        </div>
                        <ul className="space-y-3 text-sm text-gray-300">
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-red-600 rounded-full"/> <span><strong>Distance:</strong> Enemies approach constantly (0% to 100%). If they reach 100%, you are overrun.</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-white rounded-full"/> <span><strong>Events:</strong> Wolves, Bears, and Storms appear randomly. Some require correct answers to banish!</span></li>
                            <li className="flex gap-2 items-start"><div className="w-2 h-2 mt-1.5 shrink-0 bg-yellow-400 rounded-full"/> <span><strong>Inferno:</strong> Correct answers charge your ability. Unleash it for massive defense.</span></li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="p-4 md:p-6 border-t border-gray-700 bg-gray-900/80 flex justify-center">
                <Button onClick={startGameFromTutorial} size="lg" variant="success" className="w-full md:w-1/3 py-4 text-xl shadow-green-900/20">
                    I'm Ready to Survive!
                </Button>
            </div>
        </div>
      </div>
  );

  if (!gameState.isPlaying) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        {showTutorial && <TutorialOverlay />}
        
        <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl max-w-md w-full text-center border-2 border-orange-500/30 relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-orange-500 via-red-500 to-purple-600"></div>
          
          <div className="flex justify-center mb-6 relative">
            <div className="absolute inset-0 bg-orange-500/20 blur-xl rounded-full"></div>
            <Flame size={64} className="text-orange-500 animate-pulse relative z-10" />
          </div>
          
          <h1 className="text-5xl font-bold text-white mb-2 tracking-tight">99 Nights</h1>
          <h2 className="text-xl text-orange-400 mb-8 tracking-widest uppercase font-bold opacity-80">Math Survival</h2>
          
          <div className="space-y-4">
            <Button onClick={startGame} size="lg" fullWidth variant="warning" className="text-lg py-4 shadow-orange-900/20">
                <Play className="inline mr-2 fill-current" /> Start Survival
            </Button>
            
            <Button onClick={() => setShowTutorial(true)} size="lg" fullWidth variant="neutral" className="text-lg py-4 border-gray-600 hover:bg-gray-700">
                <HelpCircle className="inline mr-2" /> How to Play
            </Button>
          </div>
          
          <div className="mt-8 text-xs text-gray-500 font-mono">
            v1.2 • Combining Like Terms Edition
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-gray-900 text-white p-2 md:p-6 flex flex-col md:flex-row gap-4 overflow-hidden max-h-screen relative ${shakeScreen ? 'animate-shake' : ''}`}>
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px) rotate(-1deg); }
          75% { transform: translateX(5px) rotate(1deg); }
        }
        .animate-shake { animation: shake 0.4s ease-in-out; }
        
        .wisp-float { animation: float 3s ease-in-out infinite; }
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        @keyframes pop-in {
          0% { transform: translateX(-50%) scale(0.8) translateY(-20px); opacity: 0; }
          100% { transform: translateX(-50%) scale(1) translateY(0); opacity: 1; }
        }
        .animate-pop-in { animation: pop-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }

        @keyframes pulse-red {
          0%, 100% { box-shadow: 0 0 20px 5px rgba(255, 0, 0, 0.5); transform: scale(1); }
          50% { box-shadow: 0 0 40px 10px rgba(255, 0, 0, 0.8); transform: scale(1.1); }
        }
        .animate-pulse-red { animation: pulse-red 2s infinite ease-in-out; }
      `}</style>
      
      {/* LARGE EVENT ALERT */}
      {gameState.activeEvent !== 'NONE' && (
        <div className="absolute top-24 left-1/2 z-50 w-11/12 max-w-2xl pointer-events-none animate-pop-in">
          <div className={`
            flex items-center gap-6 p-6 rounded-2xl border-4 shadow-[0_0_50px_rgba(0,0,0,0.5)] backdrop-blur-xl
            ${gameState.activeEvent === 'WIND' ? 'bg-blue-900/90 border-blue-400 text-blue-50' : 
              gameState.activeEvent === 'RUSH' ? 'bg-red-900/90 border-red-500 text-red-50' : 
              gameState.activeEvent === 'DEER' ? 'bg-black/95 border-red-700 text-red-500' :
              gameState.activeEvent === 'RAM' ? 'bg-orange-900/90 border-orange-500 text-orange-50' :
              gameState.activeEvent === 'BEAR' ? 'bg-stone-900/90 border-stone-500 text-stone-50' :
              gameState.activeEvent === 'OWL' ? 'bg-purple-900/90 border-purple-500 text-purple-50' :
              'bg-gray-800/90 border-gray-400 text-gray-50'}
          `}>
            <div className={`p-4 rounded-full border-2 
              ${gameState.activeEvent === 'WIND' ? 'bg-blue-950 border-blue-400' : 
                gameState.activeEvent === 'RUSH' ? 'bg-red-950 border-red-500' : 
                gameState.activeEvent === 'DEER' ? 'bg-black border-red-600 animate-pulse' :
                'bg-gray-900 border-gray-400'}
            `}>
              {gameState.activeEvent === 'WIND' && <Wind size={48} className="animate-pulse" />}
              {gameState.activeEvent === 'RUSH' && <ChevronsRight size={48} className="animate-pulse" />}
              {gameState.activeEvent === 'FOG' && <CloudFog size={48} className="animate-pulse" />}
              {gameState.activeEvent === 'DEER' && <Eye size={48} className="animate-pulse text-red-600" />}
              
              {gameState.activeEvent === 'BUNNY' && <Rabbit size={48} className="animate-bounce" />}
              {gameState.activeEvent === 'WOLF' && <PawPrint size={48} className="text-gray-400" />}
              {gameState.activeEvent === 'ALPHA_WOLF' && <Swords size={48} className="text-red-400 animate-pulse" />}
              {gameState.activeEvent === 'BEAR' && <PawPrint size={48} className="text-stone-400 scale-125" />}
              {gameState.activeEvent === 'RAM' && <Activity size={48} className="text-orange-400 animate-pulse" />}
              {gameState.activeEvent === 'OWL' && <Bird size={48} className="text-purple-400" />}
            </div>
            
            <div className="flex-1">
              <h2 className="text-3xl font-black italic uppercase tracking-wider mb-1 drop-shadow-md">
                 {gameState.activeEvent === 'WIND' && "Sudden Gust!"}
                 {gameState.activeEvent === 'RUSH' && "Creature Rush!"}
                 {gameState.activeEvent === 'FOG' && "Mysterious Fog!"}
                 {gameState.activeEvent === 'DEER' && "THE EVIL DEER"}
                 {gameState.activeEvent === 'BUNNY' && "Thieving Bunny"}
                 {gameState.activeEvent === 'WOLF' && "Stalking Wolf"}
                 {gameState.activeEvent === 'ALPHA_WOLF' && "ALPHA WOLF"}
                 {gameState.activeEvent === 'BEAR' && "ANGRY BEAR"}
                 {gameState.activeEvent === 'RAM' && "CHARGING RAM"}
                 {gameState.activeEvent === 'OWL' && "Watching Owl"}
              </h2>
              <p className="text-xl font-bold opacity-90">
                 {gameState.activeEvent === 'WIND' && "Fire is dying rapidly!"}
                 {gameState.activeEvent === 'RUSH' && "Enemies are sprinting!"}
                 {gameState.activeEvent === 'FOG' && "Shadow Wisps are swarming!"}
                 {gameState.activeEvent === 'DEER' && "ANSWER CORRECTLY TO BANISH IT!"}
                 {gameState.activeEvent === 'BUNNY' && "It's stealing your firewood!"}
                 {gameState.activeEvent === 'WOLF' && "Enemies approach faster!"}
                 {gameState.activeEvent === 'ALPHA_WOLF' && "Massive threat incoming!"}
                 {gameState.activeEvent === 'BEAR' && "It's mauling you! Defend!"}
                 {gameState.activeEvent === 'RAM' && `IMPACT IN ${gameState.eventTimer}s! ANSWER NOW!`}
                 {gameState.activeEvent === 'OWL' && "Draining your energy..."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* EVIL DEER VISUALS */}
      {gameState.activeEvent === 'DEER' && (
         <>
           <div className="absolute inset-0 bg-black/40 z-40 pointer-events-none flex items-center justify-center">
             {/* Vignette effect */}
             <div className="absolute inset-0" style={{background: 'radial-gradient(circle, transparent 40%, black 100%)'}}></div>
           </div>
           {/* GLOWING RED EYES */}
           <div className="absolute top-[30%] left-1/2 -translate-x-1/2 z-40 pointer-events-none flex gap-12">
              <div className="w-8 h-8 rounded-full bg-red-600 animate-pulse-red"></div>
              <div className="w-8 h-8 rounded-full bg-red-600 animate-pulse-red"></div>
           </div>
         </>
      )}

      {/* FOG OVERLAY */}
      {gameState.activeEvent === 'FOG' && (
         <div className="absolute inset-0 bg-gray-500/20 backdrop-blur-[2px] z-40 pointer-events-none flex items-center justify-center animate-pulse">
           {/* Ambient fog overlay */}
         </div>
      )}

      {/* RENDER ACTIVE WISPS */}
      {gameState.wisps.map(wisp => (
        <div 
          key={wisp.id}
          onClick={(e) => handleWispClick(wisp.id, e)}
          className="absolute z-50 cursor-pointer wisp-float group transition-transform active:scale-90"
          style={{ top: `${wisp.top}%`, left: `${wisp.left}%` }}
        >
          <div className="relative">
            <Ghost size={48} className="text-purple-400 opacity-90 drop-shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
            <div className="absolute -top-2 -right-2 bg-red-600 rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold border border-white">
              {wisp.life}s
            </div>
            {/* Hover tooltip hint */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 text-[10px] bg-black/80 px-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none">
              BANISH!
            </div>
          </div>
        </div>
      ))}

      {/* GAME OVER OVERLAY */}
      {gameState.gameOver && (
        <div className="absolute inset-0 z-50 bg-black/90 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-gray-800 p-8 rounded-xl border-2 border-red-600 text-center max-w-lg shadow-2xl">
            <Skull size={64} className="mx-auto text-red-500 mb-4" />
            <h2 className="text-4xl font-bold text-red-500 mb-2">YOU DIED</h2>
            <p className="text-xl text-white mb-6">Survived until Night {gameState.night}</p>
            <p className="text-gray-400 mb-8">{gameState.gameOverReason}</p>
            <Button onClick={startGame} variant="danger" size="lg">
              <RotateCcw className="inline mr-2" /> Try Again
            </Button>
          </div>
        </div>
      )}

      {/* LEFT PANEL: CAMP */}
      <div className="flex-1 bg-gray-800 rounded-xl flex flex-col border border-gray-700 shadow-xl overflow-hidden relative transition-colors duration-500 h-[600px] md:h-auto">
        {/* Header & Stats fixed at top */}
        <div className="p-4 pb-2 bg-gray-800 z-20 shadow-md border-b border-gray-700">
             <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="bg-orange-900/50 p-2 rounded-lg"><Flame className="text-orange-500" size={24}/></div>
                <h2 className="text-2xl font-bold text-orange-100">Camp</h2>
              </div>
              {gameState.fortifyActive && (
                 <div className="flex items-center gap-1 bg-green-900/50 px-2 py-1 rounded border border-green-500/50">
                   <Shield size={16} className="text-green-400" />
                   <span className="text-xs font-bold text-green-200">{gameState.fortifyTimer}s</span>
                 </div>
              )}
            </div>

            <div className="space-y-1">
                 {/* FIX: MOVED NIGHT NUMBER AND LABEL CLOSER TOGETHER */}
                 <div className="flex items-baseline gap-2 mb-2">
                   <span className="text-xs text-gray-400 uppercase tracking-widest font-bold">
                     {gameState.phase === 'DAWN' ? 'DAWN' : 'NIGHT'}
                   </span>
                   <span className="text-2xl font-bold text-white leading-none">{gameState.night}</span>
                </div>
                
                <ProgressBar 
                    label="Fire" 
                    value={gameState.fire} 
                    colorClass="bg-orange-500" 
                    showValue 
                    animatePulse={gameState.fire < 30}
                />
                 <div className="grid grid-cols-2 gap-2">
                    <ProgressBar 
                        label="Health" 
                        value={gameState.health} 
                        colorClass="bg-green-500" 
                        showValue 
                    />
                    <ProgressBar 
                        label="Energy" 
                        value={gameState.energy} 
                        colorClass="bg-blue-500" 
                        showValue 
                    />
                 </div>
            </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4 pt-2 space-y-4">
            
            {/* 1. Manual Actions Grid */}
            <div className="grid grid-cols-3 gap-2">
                 <Button onClick={handleGatherWood} variant="neutral" size="sm" className="text-xs py-2 h-auto flex flex-col gap-1" disabled={gameState.gameOver || gameState.phase === 'DAWN'}>
                    <Axe size={16} className="text-orange-400" /> 
                    <span className="leading-none">Gather</span>
                    <span className="text-[9px] text-orange-200/70 font-mono">+Fire / -5 NRG</span>
                </Button>
                <Button onClick={handleSearch} variant="neutral" size="sm" className="text-xs py-2 h-auto flex flex-col gap-1" disabled={gameState.gameOver || gameState.phase === 'DAWN' || gameState.childrenFound >= 4}>
                    <Search size={16} className="text-yellow-400" /> 
                    <span className="leading-none">Search</span>
                    <span className="text-[9px] text-blue-300/80 font-mono">-30 NRG</span>
                </Button>
                 <Button onClick={handleRest} variant="neutral" size="sm" className="text-xs py-2 h-auto flex flex-col gap-1" disabled={gameState.gameOver || gameState.energy >= 100 || gameState.phase === 'DAWN'}>
                    <Moon size={16} className="text-blue-200" /> 
                    <span className="leading-none">Rest</span>
                    <span className="text-[9px] text-gray-400 font-mono">+25 NRG / -10F</span>
                </Button>
                 <Button onClick={handleHeal} variant="neutral" size="sm" className="text-xs py-2 h-auto flex flex-col gap-1" disabled={gameState.gameOver || gameState.phase === 'DAWN'}>
                    <Heart size={16} className="text-green-400" /> 
                    <span className="leading-none">Heal</span>
                    <span className="text-[9px] text-red-300/80 font-mono">-20N / -10F</span>
                </Button>
                <Button onClick={handleFortify} variant="neutral" size="sm" className="text-xs py-2 h-auto flex flex-col gap-1 col-span-2" disabled={gameState.gameOver || gameState.fortifyActive || gameState.phase === 'DAWN'}>
                    <div className="flex items-center gap-2">
                        <Shield size={16} className="text-blue-400" /> 
                        <span className="leading-none">Fortify Camp</span>
                    </div>
                    <span className="text-[9px] text-blue-300/80 font-mono">-20 NRG (10s Defense)</span>
                </Button>
            </div>

            {/* 2. Survivors Section (List View) */}
            <div className="bg-gray-700/30 rounded-xl p-3 border border-gray-600">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex justify-between">
                    <span>Active Survivors</span>
                    <span>{gameState.bots.length}/{MAX_BOTS}</span>
                </h3>
                
                <div className="space-y-2">
                    {gameState.bots.map(bot => {
                        const details = getRoleDetails(bot.role);
                        const progress = ((bot.maxTimer - bot.timer) / bot.maxTimer) * 100;
                        return (
                            <div key={bot.id} className="bg-gray-800 p-2 rounded-lg border border-gray-600 relative overflow-hidden group">
                                <div className="flex items-center gap-3 relative z-10 mb-1">
                                    <div className={`p-1.5 rounded-full ${
                                         bot.role === 'SCOUT' ? 'bg-orange-900/50 text-orange-400' : 
                                         bot.role === 'GUARD' ? 'bg-blue-900/50 text-blue-400' :
                                         bot.role === 'HEALER' ? 'bg-green-900/50 text-green-400' :
                                         bot.role === 'SCHOLAR' ? 'bg-yellow-900/50 text-yellow-400' :
                                         bot.role === 'TRAPPER' ? 'bg-gray-700 text-gray-400' :
                                         bot.role === 'ALCHEMIST' ? 'bg-pink-900/50 text-pink-400' :
                                         'bg-purple-900/50 text-purple-400'
                                    }`}>
                                         {bot.role === 'SCOUT' && <Axe size={14} />}
                                         {bot.role === 'GUARD' && <ShieldCheck size={14} />}
                                         {bot.role === 'HEALER' && <Stethoscope size={14} />}
                                         {bot.role === 'SCHOLAR' && <BookOpen size={14} />}
                                         {bot.role === 'MYSTIC' && <Wand2 size={14} />}
                                         {bot.role === 'TRAPPER' && <Crosshair size={14} />}
                                         {bot.role === 'ALCHEMIST' && <FlaskConical size={14} />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-center">
                                            <span className="font-bold text-sm text-gray-200">{bot.name}</span>
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); handleDismiss(bot.id, bot.name); }}
                                                className="text-gray-500 hover:text-red-400 p-1"
                                                title="Dismiss"
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                        <div className="text-[10px] text-gray-400 font-mono flex items-center gap-1">
                                            <span>{details.effect}</span>
                                            <span className="text-gray-600">|</span>
                                            <Clock size={8} /> {details.interval}
                                        </div>
                                    </div>
                                </div>
                                {/* Timer Bar */}
                                <div className="absolute bottom-0 left-0 h-1 bg-gray-700 w-full">
                                    <div className={`h-full transition-all duration-1000 ease-linear ${
                                         bot.role === 'SCOUT' ? 'bg-orange-500' : 
                                         bot.role === 'GUARD' ? 'bg-blue-500' :
                                         bot.role === 'HEALER' ? 'bg-green-500' :
                                         bot.role === 'SCHOLAR' ? 'bg-yellow-500' :
                                         bot.role === 'TRAPPER' ? 'bg-gray-500' :
                                         bot.role === 'ALCHEMIST' ? 'bg-pink-500' :
                                         'bg-purple-500'
                                    }`} style={{ width: `${progress}%` }}></div>
                                </div>
                            </div>
                        );
                    })}
                    {gameState.bots.length === 0 && (
                        <div className="text-center py-4 px-2 border border-dashed border-gray-600 rounded-lg text-gray-500 text-xs italic">
                            Camp is empty. Recruit survivors to automate tasks.
                        </div>
                    )}
                </div>
            </div>

            {/* 3. Recruitment Section (Expanded Cards) */}
            <div className="bg-gray-700/30 rounded-xl p-3 border border-gray-600">
                 <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex justify-between items-center">
                    <span>Available Recruits</span>
                    {gameState.phase === 'DAWN' && <span className="text-[9px] bg-yellow-900/50 text-yellow-200 px-1 rounded animate-pulse">NEW</span>}
                </h3>
                <div className="space-y-2">
                    {gameState.shopOfferings.map((role, idx) => {
                         const affordable = canAfford(role);
                         const cost = getCost(role);
                         const details = getRoleDetails(role);
                         
                         return (
                           <div key={idx} className="flex gap-1">
                                <button
                                    onClick={() => handleRecruit(role)}
                                    disabled={gameState.gameOver || gameState.phase === 'DAWN' || !affordable || isFull}
                                    className={`flex-1 text-left p-2 rounded-lg border flex items-center gap-3 transition-all ${
                                        affordable && !isFull
                                        ? 'bg-gray-800 border-gray-600 hover:border-gray-400 hover:bg-gray-750' 
                                        : 'bg-gray-800/50 border-gray-700 opacity-60 cursor-not-allowed grayscale'
                                    }`}
                                >
                                    <div className={`p-2 rounded-lg shrink-0 ${
                                        role === 'SCOUT' ? 'bg-orange-900/30 text-orange-400' : 
                                        role === 'GUARD' ? 'bg-blue-900/30 text-blue-400' :
                                        role === 'HEALER' ? 'bg-green-900/30 text-green-400' :
                                        role === 'SCHOLAR' ? 'bg-yellow-900/30 text-yellow-400' :
                                        role === 'TRAPPER' ? 'bg-gray-800 text-gray-400' :
                                        role === 'ALCHEMIST' ? 'bg-pink-900/30 text-pink-400' :
                                        'bg-purple-900/30 text-purple-400'
                                    }`}>
                                        {role === 'SCOUT' && <Axe size={16} />}
                                        {role === 'GUARD' && <ShieldCheck size={16} />}
                                        {role === 'HEALER' && <Stethoscope size={16} />}
                                        {role === 'SCHOLAR' && <BookOpen size={16} />}
                                        {role === 'MYSTIC' && <Wand2 size={16} />}
                                        {role === 'TRAPPER' && <Crosshair size={16} />}
                                        {role === 'ALCHEMIST' && <FlaskConical size={16} />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-center">
                                            <span className="font-bold text-sm text-gray-200 capitalize">{role.toLowerCase()}</span>
                                            <span className={`text-xs font-mono font-bold ${affordable ? 'text-white' : 'text-red-400'}`}>
                                                {cost.val} {cost.type}
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-gray-400 font-mono">
                                            {details.desc} ({details.interval})
                                        </div>
                                    </div>
                                </button>
                                
                                <button
                                    onClick={() => handleRerollOffer(idx)}
                                    disabled={gameState.gameOver || gameState.energy < REROLL_COST || gameState.phase === 'DAWN'}
                                    className="bg-gray-800 border border-gray-600 rounded-lg p-2 text-gray-400 hover:text-white hover:border-gray-400 hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed flex flex-col items-center justify-center gap-1 w-12"
                                    title="Reroll (5 NRG)"
                                >
                                    <RefreshCw size={14} />
                                    <span className="text-[9px] font-mono text-blue-300">-{REROLL_COST}</span>
                                </button>
                           </div>
                         );
                    })}
                </div>
            </div>
        </div>
      </div>

      {/* CENTER PANEL: MATH ACTIONS OR DAWN UI */}
      <div className="flex-[2] bg-gray-800 rounded-xl p-4 border border-gray-700 shadow-xl flex flex-col relative overflow-hidden">
        
        {/* DAWN OVERLAY */}
        {gameState.phase === 'DAWN' ? (
           <div className="flex flex-col h-full animate-fade-in">
             <div className="flex flex-col items-center justify-center flex-1 text-center">
               <Sun size={80} className="text-yellow-400 mb-4 animate-pulse" />
               <h2 className="text-3xl font-bold text-yellow-100 mb-2">Dawn Breaks</h2>
               <p className="text-gray-300 mb-8 max-w-md">
                 You survived Night {gameState.night}. The creatures retreat into the shadows.
                 <br/>
                 <span className="text-sm text-gray-500">The next night will be harder. Prepare yourself.</span>
               </p>
               
               <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
                 <Button onClick={() => handleDawnAction('FIRE')} variant="neutral" className="flex flex-col h-32 p-4 gap-2 hover:bg-orange-900/40 border-orange-500/50">
                    <Flame className="text-orange-500 mb-1" size={32} />
                    <span className="font-bold">Stoke Fire</span>
                    <span className="text-xs text-gray-400">+50 Fire</span>
                 </Button>
                 
                 <Button onClick={() => handleDawnAction('HEAL')} variant="neutral" className="flex flex-col h-32 p-4 gap-2 hover:bg-green-900/40 border-green-500/50">
                    <Heart className="text-green-500 mb-1" size={32} />
                    <span className="font-bold">Deep Rest</span>
                    <span className="text-xs text-gray-400">+20 HP / +60 NRG</span>
                 </Button>
                 
                 <Button onClick={() => handleDawnAction('CHARGE')} variant="neutral" className="flex flex-col h-32 p-4 gap-2 hover:bg-purple-900/40 border-purple-500/50">
                    <Zap className="text-purple-500 mb-1" size={32} />
                    <span className="font-bold">Sharpen Skills</span>
                    <span className="text-xs text-gray-400">Full Ability Charge</span>
                 </Button>
               </div>
             </div>
           </div>
        ) : (
          /* NIGHT UI */
          <>
            <div className="flex items-center justify-between mb-4 border-b border-gray-700 pb-2">
              <div className="flex items-center gap-2">
                <div className="bg-blue-900/50 p-2 rounded-lg"><Zap className="text-blue-400" size={24}/></div>
                <h2 className="text-2xl font-bold text-blue-100">Math Actions</h2>
              </div>
              {/* Combo Counter */}
              {gameState.combo > 1 && (
                <div className="flex items-center gap-1 bg-yellow-900/40 px-3 py-1 rounded-full border border-yellow-500/50 animate-bounce">
                  <Flame size={16} className="text-yellow-500" fill="currentColor" />
                  <span className="font-bold text-yellow-200">COMBO x{1 + gameState.combo * 0.1}</span>
                </div>
              )}
            </div>

            {/* Action Type Selector */}
            <div className="flex gap-2 mb-6">
              <Button 
                variant={questionContext === 'SOLVE' ? 'primary' : 'outline'} 
                size="sm" 
                className="flex-1"
                onClick={handleSolveProblem}
                disabled={gameState.gameOver}
              >
                Solve (-10 NRG)
              </Button>
              <Button 
                variant={questionContext === 'CHALLENGE' ? 'warning' : 'outline'} 
                size="sm" 
                className="flex-1"
                onClick={handleChallengeProblem}
                disabled={gameState.gameOver}
              >
                Challenge (High Reward)
              </Button>
            </div>

            {/* Question Area */}
            <div className="flex-1 flex flex-col justify-center">
              {currentQuestion ? (
                <div className="animate-fade-in">
                  <div className="bg-gray-900/50 p-6 rounded-xl border border-gray-600 mb-6 min-h-[120px] flex items-center justify-center text-center">
                    <p className="text-2xl md:text-3xl font-mono text-blue-200 whitespace-pre-wrap leading-relaxed">
                      {currentQuestion.text}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {currentQuestion.answers.map((ans, idx) => (
                      <Button 
                        key={idx} 
                        onClick={() => handleAnswer(idx)}
                        variant="neutral"
                        size="lg"
                        className="h-16 text-sm md:text-lg font-mono"
                      >
                        {ans}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500">Select an action to begin...</div>
              )}
            </div>

             {/* RESCUE MISSION UI */}
             <div className="mt-auto mb-4 bg-gray-700/50 p-3 rounded-lg border border-gray-600">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">MISSING CHILDREN</span>
                    <span className="text-xs font-mono text-gray-400">{gameState.childrenFound}/4</span>
                </div>
                <div className="flex justify-between mb-2 px-1">
                    {[0,1,2,3].map(i => (
                        <div key={i} className={`flex flex-col items-center ${i < gameState.childrenFound ? 'opacity-100 text-yellow-400' : 'opacity-30 text-gray-500'}`}>
                            <Baby size={20} className={i < gameState.childrenFound ? "drop-shadow-[0_0_5px_rgba(250,204,21,0.5)]" : ""} />
                            <span className="text-[8px] font-bold mt-0.5">{CHILD_NAMES[i]}</span>
                        </div>
                    ))}
                </div>
                {gameState.childrenFound < 4 ? (
                    <div className="relative h-2 w-full bg-gray-800 rounded-full overflow-hidden">
                        <div className="absolute inset-0 bg-yellow-600 transition-all duration-300" style={{ width: `${gameState.rescueProgress}%` }}></div>
                    </div>
                ) : (
                    <div className="text-[10px] text-center text-yellow-400 font-bold">ALL CHILDREN SAFE! (+Buffs)</div>
                )}
             </div>

            {/* Ability Charge */}
            <div className="pt-4 border-t border-gray-700">
              <ProgressBar 
                label="Ability Charge" 
                value={gameState.abilityCharge} 
                colorClass="bg-purple-500" 
                showValue
              />
            </div>
          </>
        )}

        {/* Feedback Overlay Toast */}
        {lastActionFeedback && (
            <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none px-6 py-3 rounded-full shadow-2xl border-2 z-10 transition-opacity duration-300 whitespace-nowrap
              ${lastActionFeedback.type === 'good' ? 'bg-green-900/90 border-green-500 text-green-100' : 
                lastActionFeedback.type === 'bad' ? 'bg-red-900/90 border-red-500 text-red-100' : 
                'bg-gray-700/90 border-gray-500 text-white'}`}>
                <span className="font-bold text-lg">{lastActionFeedback.msg}</span>
            </div>
        )}
      </div>

      {/* RIGHT PANEL: NIGHT THREAT */}
      <div className="flex-1 bg-gray-800 rounded-xl p-4 border border-gray-700 shadow-xl flex flex-col relative overflow-hidden">
        {/* Event Overlay */}
        {gameState.activeEvent === 'RUSH' && (
           <div className="absolute inset-0 bg-red-500/10 z-0 pointer-events-none flex items-center justify-center">
             <ChevronsRight className="text-red-400/20 w-48 h-48 animate-pulse" />
           </div>
        )}

        <div className="flex items-center gap-2 mb-4 border-b border-gray-700 pb-2 relative z-10">
          <div className="bg-red-900/50 p-2 rounded-lg"><Moon className="text-red-500" size={24}/></div>
          <h2 className="text-2xl font-bold text-red-100">Threat</h2>
        </div>

        <div className="space-y-6 flex-1 relative z-10">
          {gameState.phase === 'DAWN' ? (
             <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
               <Sun size={48} className="mb-2 text-yellow-500/50" />
               <p>Safe... for now.</p>
             </div>
          ) : (
            <>
              <div className="text-center bg-gray-900 rounded-lg p-4 border border-gray-700">
                <div className="text-sm text-gray-400 uppercase tracking-widest mb-1">Time Until Dawn</div>
                <div className={`text-5xl font-mono font-bold ${gameState.timeLeft <= 10 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                  00:{gameState.timeLeft.toString().padStart(2, '0')}
                </div>
              </div>

              <div className="relative pt-6">
                <div className="absolute top-0 right-0 text-xs text-red-400 font-bold uppercase animate-pulse">
                  Enemies Approaching
                </div>
                <ProgressBar 
                  label="Enemy Distance" 
                  value={gameState.enemyDistance} 
                  colorClass="bg-red-600" 
                  showValue
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Safe</span>
                  <span>Overrun</span>
                </div>
                {gameState.activeEvent === 'RUSH' && (
                  <div className="text-xs text-red-300 font-bold flex items-center animate-pulse mt-1 justify-center">
                    <AlertTriangle size={12} className="mr-1" /> ENEMY RUSH: Speed increased!
                  </div>
                )}
                 {gameState.activeEvent === 'WOLF' && (
                  <div className="text-xs text-gray-300 font-bold flex items-center animate-pulse mt-1 justify-center">
                    <PawPrint size={12} className="mr-1" /> WOLF PACK: Speed x2
                  </div>
                )}
                {gameState.activeEvent === 'ALPHA_WOLF' && (
                  <div className="text-xs text-red-500 font-bold flex items-center animate-pulse mt-1 justify-center">
                    <Swords size={12} className="mr-1" /> ALPHA WOLF: Speed x3.5
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3 relative z-10">
           <Button 
            onClick={handleFlare} 
            variant="neutral" 
            fullWidth 
            size="md"
            disabled={gameState.gameOver || gameState.phase === 'DAWN'}
            className="border-orange-500/50 hover:bg-orange-900/30"
          >
            <Sparkles className="inline mr-2 text-orange-400" size={18} /> 
            FLARE (-20 Fire)
          </Button>

          <div className="relative">
            <Button 
              onClick={handleAbility} 
              variant="warning" 
              fullWidth 
              size="lg"
              disabled={gameState.abilityCharge < 100 || gameState.gameOver || gameState.phase === 'DAWN'}
              className={gameState.abilityCharge >= 100 && gameState.phase === 'NIGHT' ? "animate-pulse ring-2 ring-orange-400" : ""}
            >
              <Flame className="inline mr-2" fill="currentColor" /> 
              FIRE BOOST
            </Button>
            <div className="text-center mt-2 text-xs text-gray-500">
              Requires 100% Charge
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
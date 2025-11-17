import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { TopicSelector } from './components/TopicSelector';
import { LeftPanel } from './components/ChallengeView';
import { Ide, IdeHandle } from './components/Ide';
import { Feedback } from './components/Feedback';
import { Header } from './components/Header';
import { generateChallenge, getFeedback, getHint, generateSolution, checkGoals } from './services/geminiService';
import type { FeedbackItem, Challenge, GameMode, SandpackFile, User, QuizQuestion, Goal } from './types';
import { CODING_TOPICS, DEFAULT_FILES } from './constants';
import { translations } from './translations.tsx';
import { STATIC_CHALLENGES } from './staticChallenges';
import { LoginScreen } from './components/LoginScreen';
import { Confetti } from './components/Confetti';
import { MaterialsView } from './components/MaterialsView';
import { QuizView } from './components/QuizView';
import { QUIZ_DATA } from './quizData';
import { MATERIAL_SECTIONS } from './courseMaterials.tsx';
import { GoalTracker } from './components/GoalTracker.tsx';
import { IdeSettingsModal } from './components/IdeSettingsModal.tsx';
import ConsoleOutput from './components/ConsoleOutput';
import { SandpackFiles } from '@codesandbox/sandpack-react';

type GameState = 'selection' | 'solving';
type Theme = 'light' | 'dark';
type CenterPanelView = 'ide' | 'materials' | 'quiz';
type IdeView = 'split' | 'editor' | 'preview';

const USERS_KEY = 'aiCodeTutorUsers';
const LAST_USER_KEY = 'aiCodeTutorLastUser';
const PROGRESS_KEY_PREFIX = 'aiCodeTutorProgress_';

const SOLUTION_COST = 75;
const SOLVE_REWARD = 20;
const LAST_TASK_BONUS = 50;

const SpinnerIcon = () => (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);


const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GameState>('selection');
  const [selectedMainTopic, setSelectedMainTopic] = useState<string | null>(null);
  const [selectedMainTopicKey, setSelectedMainTopicKey] = useState<string | null>(null);
  const [selectedSubTopicKey, setSelectedSubTopicKey] = useState<string | null>(null);
  const [expandedSubTopicKey, setExpandedSubTopicKey] = useState<string | null>(null);
  const [centerPanelView, setCenterPanelView] = useState<CenterPanelView>('ide');

  const [difficulty, setDifficulty] = useState<number>(1);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [ideFiles, setIdeFiles] = useState<Record<string, SandpackFile>>({});
  const [feedbackHistory, setFeedbackHistory] = useState<FeedbackItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [isApiLimitReached, setIsApiLimitReached] = useState<boolean>(false);

  const [gameMode, setGameMode] = useState<GameMode | null>(null);
  const [completedSubTopics, setCompletedSubTopics] = useState(new Set<string>());
  const [completedTasks, setCompletedTasks] = useState<Record<string, number[]>>({});
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0); // 0-4
  const [isCheckingGoals, setIsCheckingGoals] = useState<boolean>(false);
  const [completedGoals, setCompletedGoals] = useState<(boolean | undefined)[]>([]);
  const [hintsRemaining, setHintsRemaining] = useState<number>(3);
  const [language, setLanguage] = useState<'en' | 'tr' | 'it'>('en');
  const [theme, setTheme] = useState<Theme>('dark');
  const [fontSize, setFontSize] = useState<number>(14);
  const [xp, setXp] = useState<number>(200);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showCompletionPopup, setShowCompletionPopup] = useState<boolean>(false);

  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [ideView, setIdeView] = useState<IdeView>('split');

  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [refreshChallengeTrigger, setRefreshChallengeTrigger] = useState(0);

  const [activeMaterialSectionId, setActiveMaterialSectionId] = useState<string | null>('what-are-variables');
  const [isGoalPanelVisible, setIsGoalPanelVisible] = useState(true);
  const [goalPanelKey, setGoalPanelKey] = useState(0);

  const [consoleMessages, setConsoleMessages] = useState<string[]>([]);
  const [isCodeRunning, setIsCodeRunning] = useState(false);
  const [ideKey, setIdeKey] = useState(0);

  const ideRef = useRef<IdeHandle>(null);
  const t = translations[language];
  const lastErrorRef = useRef<string | null>(null);

  // Theme effect
  useEffect(() => {
    document.documentElement.classList.add('dark'); // Force dark mode for this design
    localStorage.setItem('theme', 'dark');
    setTheme('dark');
  }, []);

  const handleConsoleMessage = useCallback((message: string) => {
    setConsoleMessages(prev => [...prev, message]);
  }, []);

  const handleConsoleError = useCallback((error: string) => {
    // Clean up and format the error message
    let cleanError = error.trim();

    // Remove duplicate "Error:" prefixes if present
    cleanError = cleanError.replace(/^(Error:\s*)+/gi, 'Error: ');

    // Format the error with icon and styling
    const errorMessage = `❌ ${cleanError}`;

    setConsoleMessages(prev => {
      // Prevent consecutive duplicate error messages
      if (lastErrorRef.current === errorMessage) {
        return prev;
      }

      lastErrorRef.current = errorMessage;
      return [...prev, errorMessage];
    });
  }, []);


  const handleConsoleClear = useCallback(() => {
      setConsoleMessages([]);
      lastErrorRef.current = null;
  }, []);

  const handleRunEnd = useCallback(() => {
    setIsCodeRunning(false);
  }, []);

  const resetSessionState = useCallback(() => {
      setGameState('selection');
      setSelectedMainTopic(null);
      setSelectedMainTopicKey(null);
      setSelectedSubTopicKey(null);
      setChallenge(null);
      setFeedbackHistory([]);
      setIsSolved(false);
      setIdeFiles({});
      setGameMode(null);
      setCompletedSubTopics(new Set());
      setCompletedTasks({});
      setCurrentTaskIndex(0);
      setHintsRemaining(3);
      setIsLoading(false);
      setIsCheckingGoals(false);
      setCompletedGoals([]);
      setXp(200);
      setCenterPanelView('ide');
  }, []);

  const triggerConfetti = useCallback(() => {
    setShowConfetti(true);
    setTimeout(() => {
        setShowConfetti(false);
    }, 4000); // Confetti animation duration
  }, []);

  const handleRefreshChallenge = useCallback(() => {
    setRefreshChallengeTrigger(c => c + 1);
  }, []);

  const toggleGoalPanel = () => {
    setIsGoalPanelVisible(v => {
        if (v) { // If it's currently visible and about to be hidden
            return false;
        } else { // If it's hidden and about to be shown
            setGoalPanelKey(k => k + 1); // Increment key to force remount and re-animate
            return true;
        }
    });
};

  const saveCurrentProgress = useCallback(async () => {
    if (currentUser && gameState === 'solving' && challenge && !isRestoringSession) {
      try {
        const ideState = ideRef.current?.getFiles();
        const filesToSave = ideState ? ideState.files : ideFiles;

        const progressToSave = {
            gameState, selectedMainTopic, selectedMainTopicKey, selectedSubTopicKey,
            difficulty, challenge, ideFiles: filesToSave,
            feedbackHistory, isSolved, gameMode,
            completedSubTopics: Array.from(completedSubTopics), completedTasks, currentTaskIndex,
            hintsRemaining, language, theme, xp, completedGoals,
        };
        localStorage.setItem(`${PROGRESS_KEY_PREFIX}${currentUser.username}`, JSON.stringify(progressToSave));
      } catch (error) {
        console.error("Failed to save progress:", error);
      }
    }
  }, [
      currentUser, gameState, challenge, isRestoringSession, ideFiles,
      selectedMainTopic, selectedMainTopicKey, selectedSubTopicKey, difficulty,
      feedbackHistory, isSolved, gameMode, completedSubTopics,
      completedTasks, currentTaskIndex, hintsRemaining, language, theme, xp, completedGoals
  ]);

  // Load last user and progress on initial mount
  useEffect(() => {
    const lastUsername = localStorage.getItem(LAST_USER_KEY);
    if (lastUsername) {
        const usersJSON = localStorage.getItem(USERS_KEY);
        const users = usersJSON ? JSON.parse(usersJSON) : {};
        if (users[lastUsername]) {
            setCurrentUser({ username: lastUsername, avatar: users[lastUsername].avatar });
        }
    } else {
      setIsRestoringSession(false); // No user, so no session to restore
    }
  }, []);

  // Load user progress or start default challenge
  useEffect(() => {
    if (currentUser) {
      const userStorageKey = `${PROGRESS_KEY_PREFIX}${currentUser.username}`;
      const savedProgressJSON = localStorage.getItem(userStorageKey);
      if (savedProgressJSON) {
        try {
          const savedProgress = JSON.parse(savedProgressJSON);
          setGameState(savedProgress.gameState || 'selection');
          setSelectedMainTopic(savedProgress.selectedMainTopic);
          setSelectedMainTopicKey(savedProgress.selectedMainTopicKey);
          setSelectedSubTopicKey(savedProgress.selectedSubTopicKey);
          setDifficulty(savedProgress.difficulty || 1);
          setChallenge(savedProgress.challenge);
          setIdeFiles(savedProgress.ideFiles || {});
          setFeedbackHistory(savedProgress.feedbackHistory || []);
          setIsSolved(savedProgress.isSolved || false);
          setGameMode(savedProgress.gameMode);
          setCompletedSubTopics(new Set(savedProgress.completedSubTopics || []));
          setCompletedTasks(savedProgress.completedTasks || {});
          setCurrentTaskIndex(savedProgress.currentTaskIndex || 0);
          setHintsRemaining(savedProgress.hintsRemaining ?? 3);
          setLanguage(savedProgress.language ?? 'en');
          setXp(savedProgress.xp ?? 200);
          setCompletedGoals(savedProgress.completedGoals || []);
        } catch (error) {
          console.error("Failed to parse saved progress, starting fresh.", error);
          handleStartChallenge('JavaScript', 'variables_and_data_types', 1, 'single');
        }
      } else {
        // New user or reset, start with the first challenge by default.
        handleStartChallenge('JavaScript', 'variables_and_data_types', 1, 'single');
      }
      setIsRestoringSession(false);
    }
  }, [currentUser]);

  // Sync UI expansion state with the actual topic being solved
  useEffect(() => {
    if (centerPanelView === 'ide') {
      setExpandedSubTopicKey(selectedSubTopicKey);
    }
  }, [selectedSubTopicKey, centerPanelView]);

  const handleLogin = (username: string) => {
    const usersJSON = localStorage.getItem(USERS_KEY);
    const users = usersJSON ? JSON.parse(usersJSON) : {};
    if (users[username]) {
        setLoginError(null);
        const user = { username, avatar: users[username].avatar };
        setCurrentUser(user);
        localStorage.setItem(LAST_USER_KEY, username);
        setIsRestoringSession(true); // Trigger session restore
    } else {
        setLoginError(t.errorUserNotFound);
    }
  };

  const handleRegister = (username: string, avatar: string) => {
    const usersJSON = localStorage.getItem(USERS_KEY);
    const users = usersJSON ? JSON.parse(usersJSON) : {};
    if (users[username]) {
        setLoginError(t.errorUsernameTaken);
    } else {
        users[username] = { avatar };
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        handleLogin(username);
    }
  };

  const handleLogout = useCallback(async () => {
      await saveCurrentProgress();
      setCurrentUser(null);
      localStorage.removeItem(LAST_USER_KEY);
      resetSessionState();
      setIsRestoringSession(true); // Reset for next login
  }, [saveCurrentProgress, resetSessionState]);

  // This function only loads the challenge content and resets volatile state.
  // It has a stable function reference to prevent re-triggering the main data loading effect.
  const setupNewChallengeContent = useCallback((newChallenge: Challenge, mainTopic: string) => {
    setChallenge(newChallenge);
    const isReact = mainTopic.toLowerCase() === 'react';
    const template = isReact ? 'react' : 'javascript';
    const templateDefaults = DEFAULT_FILES[template];
    const initialFiles = { ...templateDefaults, ...newChallenge.files };
    setIdeFiles(initialFiles);

    setFeedbackHistory([]);
    setHintsRemaining(3);
    setCompletedGoals([]);
    setIdeKey(k => k + 1);
  }, []);

  // This effect handles setting the completion status *after* a new challenge has been loaded.
  useEffect(() => {
      if (!challenge || !selectedSubTopicKey) return;

      const isAlreadyCompleted = (completedTasks[selectedSubTopicKey] || []).includes(currentTaskIndex);
      setIsSolved(isAlreadyCompleted);
  }, [challenge, completedTasks, selectedSubTopicKey, currentTaskIndex]);


  const handleApiError = useCallback((error: unknown, context: string) => {
     console.error(`Error in ${context}:`, error);
     const errorMessage = String(error);
      if (errorMessage.includes('quota') || errorMessage.includes('API key') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
        setIsApiLimitReached(true);
        setFeedbackHistory(prev => [...prev, { type: 'ai', content: 'The AI service is currently unavailable (API limit may be reached). AI feedback is now disabled.' }]);
      } else {
        setFeedbackHistory(prev => [...prev, { type: 'ai', content: `Sorry, I couldn't ${context}. Please try again.` }]);
      }
  }, []);

  // Centralized effect for loading challenge content
  useEffect(() => {
    if (isRestoringSession || gameState !== 'solving' || !selectedSubTopicKey || !selectedMainTopic || !selectedMainTopicKey) {
        return;
    }

    const loadChallenge = async () => {
        setIsLoading(true);
        setChallenge(null);
        setCompletedGoals([]);

        try {
            const challengesForSubTopic = STATIC_CHALLENGES[selectedMainTopic]?.[selectedMainTopicKey]?.[selectedSubTopicKey];
            const staticChallengesInLang = challengesForSubTopic?.[language];
            const staticChallenge = staticChallengesInLang?.[currentTaskIndex];

            let newChallenge: Challenge;

            if (staticChallenge) {
                newChallenge = staticChallenge;
            } else {
                const mainTopicTitle = t.topics[selectedMainTopicKey]?.title || selectedMainTopicKey;
                const subTopicTitle = t.topics[selectedMainTopicKey]?.subTopics[selectedSubTopicKey] || selectedSubTopicKey;
                newChallenge = await generateChallenge(selectedMainTopic, mainTopicTitle, subTopicTitle, difficulty, language, currentTaskIndex);
            }
            setupNewChallengeContent(newChallenge, selectedMainTopic);
        } catch (error) {
            handleApiError(error, 'load challenge');
        } finally {
            setIsLoading(false);
        }
    };

    loadChallenge();
  }, [selectedSubTopicKey, currentTaskIndex, isRestoringSession, gameState, difficulty, language, selectedMainTopic, selectedMainTopicKey, handleApiError, setupNewChallengeContent, t.topics, refreshChallengeTrigger]);


  const handleStartChallenge = useCallback((mainTopic: string, mainTopicKey: string, level: number, mode: GameMode) => {
    setGameState('solving');
    setSelectedMainTopic(mainTopic);
    setSelectedMainTopicKey(mainTopicKey);
    setDifficulty(level);
    setGameMode(mode);
    setCompletedSubTopics(new Set());
    setCompletedTasks({});
    setCenterPanelView('ide');
    setCompletedGoals([]);

    const firstSubTopicKey = CODING_TOPICS[mainTopic]?.[mainTopicKey]?.subTopics[0]?.key;
    if (firstSubTopicKey) {
        setSelectedSubTopicKey(firstSubTopicKey);
        setCurrentTaskIndex(0);
    } else {
        console.error("No subtopics found for this topic");
        setGameState('selection');
    }
  }, []);

  const activateNewSubTopic = useCallback((subTopicKey: string) => {
    if (subTopicKey !== selectedSubTopicKey) {
        setSelectedSubTopicKey(subTopicKey);
        setCurrentTaskIndex(0);
        setIsSolved(false);
        setFeedbackHistory([]);
        setHintsRemaining(3);
        setCompletedGoals([]);
    }
  }, [selectedSubTopicKey]);

  const handleSubTopicClick = useCallback(async (subTopicKey: string) => {
    const isCurrentlyExpanded = expandedSubTopicKey === subTopicKey;

    setExpandedSubTopicKey(isCurrentlyExpanded ? null : subTopicKey);

    if (!isCurrentlyExpanded) {
        await saveCurrentProgress();
        activateNewSubTopic(subTopicKey);
        setCenterPanelView('ide');
    }
  }, [expandedSubTopicKey, activateNewSubTopic, saveCurrentProgress]);

  const handleSelectTask = useCallback(async (taskIndex: number) => {
    if (currentTaskIndex !== taskIndex || centerPanelView !== 'ide') {
        await saveCurrentProgress();
        setCurrentTaskIndex(taskIndex);
        setIsSolved(false);
        setFeedbackHistory([]);
        setHintsRemaining(3);
        setCompletedGoals([]);
        setCenterPanelView('ide');
    }
  }, [currentTaskIndex, saveCurrentProgress, centerPanelView]);

  const handleShowMaterials = () => {
    setCenterPanelView('materials');
    setExpandedSubTopicKey(null);
  };

  const handleBackToIde = () => {
    setCenterPanelView('ide');
    setExpandedSubTopicKey(selectedSubTopicKey);
  };

  const handleStartQuiz = useCallback(() => {
    if (selectedMainTopic && selectedMainTopicKey && selectedSubTopicKey) {
      const questions = QUIZ_DATA[selectedMainTopic]?.[selectedMainTopicKey]?.[selectedSubTopicKey];
      if(questions) {
        setQuizQuestions(questions);
        setCenterPanelView('quiz');
      } else {
        // Fallback if no quiz is available
        setCenterPanelView('materials');
      }
    }
  }, [selectedMainTopic, selectedMainTopicKey, selectedSubTopicKey]);

  const handleSelectMaterialSection = (id: string) => {
    setActiveMaterialSectionId(id);
  };

  const materialSectionIds = useMemo(() => {
    if (!selectedMainTopic || !selectedMainTopicKey || !selectedSubTopicKey) return [];
    // Fallback for subtopics that might not be in the material sections list
    const sections = (MATERIAL_SECTIONS[selectedMainTopic]?.[selectedMainTopicKey]?.[selectedSubTopicKey]) || MATERIAL_SECTIONS['JavaScript']?.['variables_and_data_types']?.['declarations'] || [];
    return sections.map(s => s.id);
  }, [selectedMainTopic, selectedMainTopicKey, selectedSubTopicKey]);

  const handleNextSection = () => {
    const currentIndex = materialSectionIds.indexOf(activeMaterialSectionId ?? '');
    if (currentIndex > -1 && currentIndex < materialSectionIds.length - 1) {
      setActiveMaterialSectionId(materialSectionIds[currentIndex + 1]);
    }
  };

  const handlePrevSection = () => {
    const currentIndex = materialSectionIds.indexOf(activeMaterialSectionId ?? '');
    if (currentIndex > 0) {
      setActiveMaterialSectionId(materialSectionIds[currentIndex - 1]);
    }
  };

  const handleAskQuestion = useCallback(async (question: string) => {
    if (!challenge || !ideRef.current || !question.trim()) return;
    setIsLoading(true);
    setFeedbackHistory(prev => [...prev, { type: 'user', content: question }]);

    const { files, activeFile } = ideRef.current.getFiles();

    try {
        // FIX: Argument of type 'SandpackFiles' is not assignable to parameter of type 'Record<string, SandpackFile>'.
        // The service expects each file to be an object with a `code` property, but Sandpack
        // can represent files as simple strings. This normalizes the data structure.
        const normalizedFiles: Record<string, SandpackFile> = Object.fromEntries(
          Object.entries(files).map(([path, fileContent]) => {
            if (typeof fileContent === 'string') {
              return [path, { code: fileContent }];
            }
            return [path, fileContent];
          })
        );
        const feedback = await getFeedback(challenge.description, normalizedFiles, activeFile, language, question);

        let feedbackContent = feedback;
        const prefixEnd = feedback.indexOf(': ');
        if (prefixEnd > -1) {
          feedbackContent = feedback.substring(prefixEnd + 2);
        }
        setFeedbackHistory(prev => [...prev, { type: 'ai', content: feedbackContent }]);

    } catch (error) {
        handleApiError(error, 'process your question');
    } finally {
        setIsLoading(false);
    }
  }, [challenge, language, handleApiError]);

  const handleClaimReward = () => {
    setShowCompletionPopup(false);
    const alreadyCompleted = (completedTasks[selectedSubTopicKey!] || []).includes(currentTaskIndex);
    if (!isSolved && !alreadyCompleted) {
        if (currentTaskIndex === 4) { // Last task of a sub-topic (0-indexed)
            setXp(prev => prev + LAST_TASK_BONUS);
        } else {
            setXp(prev => prev + SOLVE_REWARD);
        }
    }
    setIsSolved(true);
    triggerConfetti();
  };

  const handleCheckGoals = useCallback(async () => {
    if (!challenge || !challenge.goals || !ideRef.current) return;
    setIsCheckingGoals(true);
    setCompletedGoals(new Array(challenge.goals.length).fill(undefined)); // Reset to indicate checking

    const { files, activeFile } = ideRef.current.getFiles();
    // FIX: Property 'code' does not exist on type 'string | SandpackFile'.
    // Safely access the code property from a Sandpack file, which can be a string or an object.
    const activeFileContent = files[activeFile];
    const userCode = typeof activeFileContent === 'string' ? activeFileContent : activeFileContent?.code ?? '';

    try {
        const results = await checkGoals(challenge.description, challenge.goals, userCode, language);

        // Map results back to the original order of goals to be safe
        const statuses = challenge.goals.map(originalGoal => {
            const foundResult = results.find(res => res.title.trim().toLowerCase() === originalGoal.title.trim().toLowerCase());
            return foundResult ? foundResult.satisfied : false;
        });

        setCompletedGoals(statuses);

        const allSatisfied = statuses.every(s => s === true);
        if (allSatisfied) {
            setShowCompletionPopup(true);
        }

    } catch (error) {
        handleApiError(error, 'check goals');
        setCompletedGoals(new Array(challenge.goals.length).fill(undefined));
    } finally {
        setIsCheckingGoals(false);
    }
}, [challenge, language, handleApiError]);

  const handleGetHint = useCallback(async () => {
    if (!challenge || hintsRemaining <= 0 || isApiLimitReached || isSolved || !ideRef.current) return;

    setIsLoading(true);
    setHintsRemaining(prev => prev - 1);
    setIsFeedbackModalOpen(true); // Open the modal to show the hint

    try {
        const { files, activeFile } = ideRef.current.getFiles();
        // FIX: Argument of type 'SandpackFiles' is not assignable to parameter of type 'Record<string, SandpackFile>'.
        // The service expects each file to be an object with a `code` property, but Sandpack
        // can represent files as simple strings. This normalizes the data structure.
        const normalizedFiles: Record<string, SandpackFile> = Object.fromEntries(
          Object.entries(files).map(([path, fileContent]) => {
            if (typeof fileContent === 'string') {
              return [path, { code: fileContent }];
            }
            return [path, fileContent];
          })
        );
        const hint = await getHint(challenge.description, normalizedFiles, activeFile, language);

        setFeedbackHistory(prev => [...prev, { type: 'ai', content: hint, isHint: true }]);
    } catch (error) {
        handleApiError(error, 'get a hint');
        setHintsRemaining(prev => prev + 1); // Refund hint on error
    } finally {
        setIsLoading(false);
    }
  }, [challenge, hintsRemaining, isApiLimitReached, isSolved, language, handleApiError]);

  const handleShowSolution = async () => {
    if (!challenge || !selectedMainTopic || !selectedMainTopicKey || xp < SOLUTION_COST) return;
    setIsLoading(true);
    setXp(prev => prev - SOLUTION_COST);

    try {
      let solutionCode: string | undefined;
      const staticChallengesForLang = STATIC_CHALLENGES[selectedMainTopic]?.[selectedMainTopicKey]?.[selectedSubTopicKey!]?.[language];
      const staticChallenge = staticChallengesForLang?.[currentTaskIndex];

      if (staticChallenge?.solution) {
        solutionCode = staticChallenge.solution;
      } else {
        solutionCode = await generateSolution(challenge, language);
      }

      if (solutionCode) {
        const mainFile = selectedMainTopic.toLowerCase() === 'react' ? '/App.js' : '/index.js';

        const newIdeFiles = { ...ideFiles, [mainFile]: { code: solutionCode } };
        setIdeFiles(newIdeFiles);
        setIdeKey(k => k + 1);

        setFeedbackHistory(prev => [...prev, { type: 'ai', content: "Here's one possible solution. I've updated the code in the editor for you." }]);
        setIsSolved(true);
        setCompletedGoals(new Array(challenge.goals.length).fill(true));
        triggerConfetti();
      }
    } catch (error) {
      handleApiError(error, 'generate solution');
      setXp(prev => prev + SOLUTION_COST); // Refund XP on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChallenge = useCallback(async () => {
    if (!challenge || !selectedMainTopic) return;

    if (window.confirm("Are you sure you want to reset this exercise? Your current code will be erased and your goal progress will be lost.")) {
      const isReact = selectedMainTopic.toLowerCase() === 'react';
      const template = isReact ? 'react' : 'javascript';
      const templateDefaults = DEFAULT_FILES[template];
      const initialFiles = { ...templateDefaults, ...challenge.files };
      setIdeFiles(initialFiles);
      setIdeKey(k => k + 1);

      setCompletedGoals([]);
      setIsSolved(false);
      setHintsRemaining(3);
      setFeedbackHistory([{ type: 'ai', content: t.codeResetConfirmation }]);
    }
  }, [challenge, selectedMainTopic, t.codeResetConfirmation]);

  useEffect(() => {
    if (isSolved && selectedSubTopicKey) {
        const currentCompletedForTopic = completedTasks[selectedSubTopicKey] || [];
        if (!currentCompletedForTopic.includes(currentTaskIndex)) {
            setCompletedTasks(prev => {
                const updated = { ...prev };
                const newCompleted = [...currentCompletedForTopic, currentTaskIndex].sort((a, b) => a - b);
                updated[selectedSubTopicKey] = newCompleted;

                if (newCompleted.length === 5) {
                    setCompletedSubTopics(currentCompleted => new Set(currentCompleted).add(selectedSubTopicKey));
                }

                return updated;
            });
        }
    }
}, [isSolved, selectedSubTopicKey, currentTaskIndex, completedTasks]);

  const currentSubTopics = useMemo(() =>
    selectedMainTopic && selectedMainTopicKey
        ? CODING_TOPICS[selectedMainTopic]?.[selectedMainTopicKey]?.subTopics ?? []
        : [],
    [selectedMainTopic, selectedMainTopicKey]
  );

  const activeSubTopicIndex = useMemo(() =>
    currentSubTopics.findIndex(st => st.key === selectedSubTopicKey),
    [currentSubTopics, selectedSubTopicKey]
  );

  const chapterProgress = useMemo(() => {
    const totalChapterTasks = currentSubTopics.length * 5;
    if (totalChapterTasks === 0) return 0;

    const totalCompletedTasks = Object.values(completedTasks as Record<string, number[]>).reduce(
      (acc, tasks) => acc + tasks.length,
      0
    );

    return (totalCompletedTasks / totalChapterTasks) * 100;
  }, [currentSubTopics, completedTasks]);

  const handlePrevChallenge = useCallback(async () => {
      await saveCurrentProgress();
      if (currentTaskIndex > 0) {
          setCurrentTaskIndex(prev => prev - 1);
          setIsSolved(false);
          setCompletedGoals([]);
      } else if (activeSubTopicIndex > 0) {
          const prevSubTopicKey = currentSubTopics[activeSubTopicIndex - 1].key;
          setSelectedSubTopicKey(prevSubTopicKey);
          setCurrentTaskIndex(4); // Go to last task of previous sub-topic
          setIsSolved(false);
          setCompletedGoals([]);
      }
  }, [saveCurrentProgress, currentTaskIndex, activeSubTopicIndex, currentSubTopics]);

  const handleNextChallenge = useCallback(async () => {
    await saveCurrentProgress();
    if (currentTaskIndex < 4) {
        setCurrentTaskIndex(prev => prev + 1);
        setIsSolved(false);
        setCompletedGoals([]);
    } else if (activeSubTopicIndex < currentSubTopics.length - 1) {
        const allTasksInCurrentSubTopicCompleted = (completedTasks[selectedSubTopicKey!]?.length || 0) === 5;
        if (allTasksInCurrentSubTopicCompleted) {
             const nextSubTopicKey = currentSubTopics[activeSubTopicIndex + 1].key;
             setSelectedSubTopicKey(nextSubTopicKey);
             setCurrentTaskIndex(0);
             setIsSolved(false);
             setCompletedGoals([]);
        }
    }
  }, [saveCurrentProgress, currentTaskIndex, activeSubTopicIndex, currentSubTopics, completedTasks, selectedSubTopicKey]);

  const handleRunCode = () => {
    setConsoleMessages([]); // Clear console immediately for better UX
    setIsCodeRunning(true);
    ideRef.current?.runCode();
  };

  const actionButtonClass = "px-4 h-10 flex items-center justify-center text-sm rounded-lg transition-all duration-200 font-bold font-sans shadow-md disabled:opacity-50 disabled:cursor-not-allowed";

  const allTasksInCurrentSubTopicCompleted = (completedTasks[selectedSubTopicKey!]?.length || 0) === 5;
  const isAtEndOfSubtopic = currentTaskIndex >= 4;
  const isAtEndOfCourse = activeSubTopicIndex >= currentSubTopics.length - 1 && isAtEndOfSubtopic;

  if (isRestoringSession && !currentUser) {
    return <div className="h-screen w-screen bg-black"></div>;
  }

  return (
    <div className="h-screen w-screen text-gray-100 p-2 flex flex-col gap-2 overflow-hidden">
      {showConfetti && <Confetti />}
      <IdeSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        view={ideView}
        onViewChange={setIdeView}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        theme={theme}
        onThemeChange={setTheme}
      />
      {!currentUser ? (
         <LoginScreen onLogin={handleLogin} onRegister={handleRegister} error={loginError} clearError={() => setLoginError(null)} t={t} />
      ) : gameState === 'selection' ? (
        <TopicSelector topics={CODING_TOPICS} onStart={handleStartChallenge} disabled={isLoading} t={t} />
      ) : (
        <>
          <Header
            user={currentUser}
            chapterProgress={chapterProgress}
            subTopicsCount={currentSubTopics.length}
            completedSubTopicsCount={completedSubTopics.size}
            xp={xp}
            language={language}
            onLanguageChange={setLanguage}
            isGoalPanelVisible={isGoalPanelVisible}
            onToggleGoalPanel={toggleGoalPanel}
          />
          <main className="flex-grow flex flex-row gap-2 min-h-0">
            {/* Left Panel */}
            <div className="w-[25%] flex-shrink-0 flex flex-col bg-[#0D1117] rounded-lg overflow-hidden border border-zinc-800">
               <LeftPanel
                challenge={challenge}
                isLoading={isLoading && !challenge}
                difficulty={difficulty}
                t={t}
                mainTopic={selectedMainTopic}
                mainTopicKey={selectedMainTopicKey}
                subTopics={currentSubTopics}
                expandedSubTopicKey={expandedSubTopicKey}
                selectedSubTopicKey={selectedSubTopicKey}
                onSelectSubTopic={handleSubTopicClick}
                onSelectTask={handleSelectTask}
                onShowMaterials={handleShowMaterials}
                onBackToIde={handleBackToIde}
                completedSubTopics={completedSubTopics}
                completedTasks={completedTasks}
                currentTaskIndex={currentTaskIndex}
                centerPanelView={centerPanelView}
                onSelectMaterialSection={handleSelectMaterialSection}
                onStartQuiz={handleStartQuiz}
                activeMaterialSectionId={activeMaterialSectionId}
                language={language}
              />
            </div>

            {/* Center Panel */}
            <div className={`flex flex-col gap-2 transition-all duration-500 ease-in-out ${isGoalPanelVisible ? 'w-[50%]' : 'w-[75%]'}`}>
              {centerPanelView === 'ide' ? (
                <>
                  <div className="flex-1 bg-black rounded-lg overflow-hidden border border-zinc-800 relative" style={{ minHeight: 0 }}>
                      {isLoading && !challenge ? (
                        <div className="w-full h-full flex items-center justify-center">
                          <p className="text-slate-400 animate-pulse">Loading IDE...</p>
                        </div>
                      ) : (
                        challenge && selectedMainTopic && Object.keys(ideFiles).length > 0 && (
                          <Ide
                            ref={ideRef}
                            key={ideKey}
                            initialFiles={ideFiles}
                            mainTopic={selectedMainTopic}
                            fontSize={fontSize}
                            theme={theme}
                            view={ideView}
                            onConsoleMessage={handleConsoleMessage}
                            onConsoleError={handleConsoleError}
                            onConsoleClear={handleConsoleClear}
                            onRunEnd={handleRunEnd}
                          />
                        )
                      )}
                    </div>
                    <div className="h-[200px] bg-black rounded-lg overflow-hidden border border-zinc-800">
                        <ConsoleOutput messages={consoleMessages} isRunning={isCodeRunning} />
                    </div>
                  </>
              ) : centerPanelView === 'materials' ? (
                <MaterialsView
                  mainTopic={selectedMainTopic}
                  mainTopicKey={selectedMainTopicKey}
                  subTopicKey={selectedSubTopicKey}
                  onBack={handleBackToIde}
                  onNextSection={handleNextSection}
                  onPrevSection={handlePrevSection}
                  onStartQuiz={handleStartQuiz}
                  t={t}
                  activeMaterialSectionId={activeMaterialSectionId}
                />
              ) : (
                 <QuizView
                  questions={quizQuestions}
                  topicTitle={selectedMainTopicKey ? t.topics[selectedMainTopicKey]?.title : ''}
                  onBackToMaterials={() => setCenterPanelView('materials')}
                />
              )}
            </div>

             {/* Right Panel */}
            <div className={`flex-shrink-0 flex flex-col rounded-lg overflow-hidden transition-all duration-500 ease-in-out ${isGoalPanelVisible ? 'w-[25%] bg-[#0D1117] border border-zinc-800 shadow-[0_0_25px_rgba(59,130,246,0.4)]' : 'w-0 border-none'}`}>
                <GoalTracker
                    key={goalPanelKey}
                    goals={challenge?.goals ?? []}
                    isLoading={isLoading && !challenge}
                    completedGoals={completedGoals}
                    onToggle={toggleGoalPanel}
                    isChecking={isCheckingGoals}
                />
            </div>
          </main>
          <footer className="flex-shrink-0 flex items-center justify-between px-4 h-16">
              <div className="flex items-center gap-4">
                <button
                  onClick={handlePrevChallenge}
                  disabled={activeSubTopicIndex <= 0 && currentTaskIndex <= 0}
                  className={`${actionButtonClass} bg-zinc-800 text-slate-300 hover:bg-zinc-700 w-36`}
                  aria-label="Previous Task"
                >
                  &lt; {t.previousChallenge}
                </button>
              </div>

              <div className="flex items-center justify-center gap-x-2">
                  <button onClick={() => setIsSettingsModalOpen(true)} className={`${actionButtonClass} bg-zinc-700 text-white hover:bg-zinc-600`} title="IDE Settings">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                  </button>
                  <button onClick={() => setIsFeedbackModalOpen(true)} className={`${actionButtonClass} bg-purple-600 text-white hover:bg-purple-500`} disabled={isLoading || isApiLimitReached}>Ask AI</button>
                  <button onClick={handleGetHint} className={`${actionButtonClass} bg-amber-600/80 text-white hover:bg-amber-500`} disabled={isSolved || isLoading || isCheckingGoals || isApiLimitReached || hintsRemaining <= 0}>{t.getHint.replace('{count}', ` ${hintsRemaining}`)}</button>
                  <button onClick={handleRunCode} className={`${actionButtonClass} bg-green-600 text-white hover:bg-green-500`}>{t.runCode}</button>
                  <button onClick={handleResetChallenge} className={`${actionButtonClass} bg-red-600/80 text-white hover:bg-red-500`} disabled={isLoading || isCheckingGoals}>{t.resetExercise}</button>
                  <button onClick={handleShowSolution} className={`${actionButtonClass} bg-yellow-600/80 text-white hover:bg-yellow-500`} disabled={isSolved || isLoading || isApiLimitReached || xp < SOLUTION_COST}>{t.showSolution.replace('{cost}', `${SOLUTION_COST}`)}</button>
                  <button
                    onClick={handleCheckGoals}
                    className={`${actionButtonClass} bg-blue-600 text-white hover:bg-blue-500 w-36 ${isCheckingGoals ? 'animate-button-blink' : ''}`}
                    disabled={isLoading || isCheckingGoals || isSolved}
                  >
                    {isCheckingGoals ? (
                        <>
                            <SpinnerIcon />
                            {t.checking}
                        </>
                    ) : (
                        t.checkGoals
                    )}
                  </button>
              </div>

              <button
                onClick={handleNextChallenge}
                disabled={!isSolved || isAtEndOfCourse}
                className={`${actionButtonClass} w-36 text-center ${isSolved ? 'bg-green-600 text-white hover:bg-green-500 animate-pulse-green' : 'bg-zinc-800 text-slate-300 hover:bg-zinc-700'}`}
              >
                {t.nextTask} &gt;
              </button>
          </footer>
        </>
      )}

      {showCompletionPopup && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center animate-fade-in-fast" >
            <div className="bg-slate-800 border border-green-500 rounded-lg shadow-2xl p-8 text-center w-full max-w-sm" onClick={e => e.stopPropagation()}>
                <div className="w-16 h-16 mx-auto mb-4 bg-green-500/20 rounded-full flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-400">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">Congratulations!</h2>
                <p className="text-slate-400 mb-6">Keep up the good work. Claim your reward to continue.</p>
                <button
                    onClick={handleClaimReward}
                    className="w-full py-3 text-base font-bold text-black bg-gradient-to-r from-green-400 to-cyan-400 rounded-lg hover:opacity-90 transition-all duration-200"
                >
                    Claim {currentTaskIndex === 4 ? LAST_TASK_BONUS : SOLVE_REWARD} XP
                </button>
            </div>
        </div>
      )}

      {isFeedbackModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={() => setIsFeedbackModalOpen(false)}>
            <div className="w-[600px] h-[70vh] bg-[#1C1C1E] rounded-lg border border-zinc-700 shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
                 <Feedback
                    history={feedbackHistory}
                    onAskQuestion={handleAskQuestion}
                    isLoading={isLoading}
                    isApiLimitReached={isApiLimitReached}
                    t={t}
                />
            </div>
        </div>
      )}

      <style>{`
        body {
           background-color: #0D1117;
           background-image: radial-gradient(circle at 1% 1%, rgba(168, 85, 247, 0.15) 0%, transparent 30%), radial-gradient(circle at 99% 99%, rgba(34, 197, 94, 0.15) 0%, transparent 30%);
        }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #4A5568; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: #718096; }
        @keyframes pulse-green {
          0%, 100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
          70% { box-shadow: 0 0 0 10px rgba(34, 197, 94, 0); }
        }
        .animate-pulse-green { animation: pulse-green 2s infinite; }
        @keyframes button-blink {
          50% { opacity: 0.6; }
        }
        .animate-button-blink {
          animation: button-blink 1s step-end infinite;
        }
        @keyframes fadeInRight {
            from { opacity: 0; transform: translateX(10px); }
            to { opacity: 1; transform: translateX(0); }
        }
        .animate-fade-in-right {
            animation: fadeInRight 0.3s ease-in-out;
        }
        @keyframes fadeInFast {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
        }
        .animate-fade-in-fast {
            animation: fadeInFast 0.3s ease-out;
        }
        @keyframes pulse-console {
          50% {
            background-color: #3b82f6;
          }
        }
        .animate-pulse-console {
          animation: pulse-console 1.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default App;

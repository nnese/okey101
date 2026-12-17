import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from './components/ChatPanel';
import { GameScreen } from './components/GameScreen';
import { MenuScreen } from './components/MenuScreen';
import { MultiplayerSession } from './components/MultiplayerSession';
import {
  createInitialState,
  maybeAiRandomCheatReport,
  runAiTurn,
  runAutoHumanTurn,
  startNewGame,
} from './game/engine';
import type { Difficulty, GameState, TurnSeconds } from './game/types';
import { readRoomFromUrl } from './multiplayer/wsUrl';

function loadTipsPref(): boolean {
  try {
    const v = localStorage.getItem('masa13-tips');
    if (v === null) return true;
    return v === '1';
  } catch {
    return true;
  }
}

export default function App() {
  const [state, setState] = useState<GameState>(createInitialState);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [turnSeconds, setTurnSeconds] = useState<TurnSeconds>(30);
  const [tipsEnabled, setTipsEnabled] = useState(loadTipsPref);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [mode, setMode] = useState<'menu' | 'solo' | 'multi'>(() =>
    readRoomFromUrl() ? 'multi' : 'menu',
  );
  const [soloChat, setSoloChat] = useState<ChatMessage[]>([]);
  const aiLock = useRef(false);
  const autoLock = useRef(false);
  /** İçecekten gelen, bir sonraki turuna eklenecek saniye */
  const drinkBank = useRef(0);

  const setTips = (v: boolean) => {
    setTipsEnabled(v);
    try {
      localStorage.setItem('masa13-tips', v ? '1' : '0');
    } catch {
      /* ignore */
    }
  };

  const humanTurn =
    mode === 'solo' &&
    state.phase === 'playing' &&
    state.currentPlayer === 0;

  useEffect(() => {
    if (!humanTurn) {
      setSecondsLeft(turnSeconds);
      autoLock.current = false;
      return;
    }
    setSecondsLeft(turnSeconds + drinkBank.current);
    drinkBank.current = 0;
    autoLock.current = false;
  }, [humanTurn, state.currentPlayer, state.round, turnSeconds]);

  const humanTurnRef = useRef(humanTurn);
  humanTurnRef.current = humanTurn;
  const onDrinkBonus = useCallback((seat: number, seconds: number) => {
    if (seat !== 0) return;
    if (humanTurnRef.current) setSecondsLeft((s) => s + seconds);
    else drinkBank.current += seconds;
  }, []);

  useEffect(() => {
    if (!humanTurn) return;

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [humanTurn, state.currentPlayer, state.round]);

  useEffect(() => {
    if (!humanTurn || secondsLeft > 0) return;
    if (autoLock.current) return;
    autoLock.current = true;
    setState((prev) => runAutoHumanTurn(prev, difficulty));
  }, [humanTurn, secondsLeft, difficulty]);

  useEffect(() => {
    if (mode !== 'solo' || state.phase !== 'playing') return;
    const current = state.players[state.currentPlayer];
    if (!current || current.isHuman) return;
    if (aiLock.current) return;

    aiLock.current = true;
    const base =
      difficulty === 'easy' ? 2200 : difficulty === 'hard' ? 1600 : 2600;
    const jitter = 400 + Math.floor(Math.random() * 1200);
    const delay = base + jitter;

    const timer = window.setTimeout(() => {
      setState((prev) => {
        const reporterId = prev.currentPlayer;
        let next = runAiTurn(prev, difficulty);
        // Tur sonrası tamamen rastgele hile ihbarı (çoğu zaman yok)
        const report = maybeAiRandomCheatReport(next, reporterId);
        if (report) next = report.state;
        aiLock.current = false;
        return next;
      });
    }, delay);

    return () => {
      window.clearTimeout(timer);
      aiLock.current = false;
    };
  }, [mode, state.phase, state.currentPlayer, difficulty]);

  if (mode === 'multi') {
    return (
      <MultiplayerSession
        difficulty={difficulty}
        turnSeconds={turnSeconds}
        tipsEnabled={tipsEnabled}
        onExit={() => {
          setMode('menu');
          setState(createInitialState());
        }}
      />
    );
  }

  if (mode === 'menu' || state.phase === 'menu') {
    return (
      <MenuScreen
        difficulty={difficulty}
        onDifficulty={setDifficulty}
        turnSeconds={turnSeconds}
        onTurnSeconds={setTurnSeconds}
        tipsEnabled={tipsEnabled}
        onTipsEnabled={setTips}
        onStart={() => {
          setMode('solo');
          setState((s) => startNewGame(s));
        }}
        onMultiplayer={() => setMode('multi')}
      />
    );
  }

  return (
    <GameScreen
      state={state}
      onChange={setState}
      onNextRound={() =>
        setState((s) => startNewGame(s, { keepScores: true }))
      }
      onNewGame={() => setState((s) => startNewGame(s))}
      onMenu={() => {
        setMode('menu');
        setState(createInitialState());
      }}
      secondsLeft={secondsLeft}
      turnSeconds={turnSeconds}
      tipsEnabled={tipsEnabled}
      onDrinkBonus={onDrinkBonus}
      chatMessages={soloChat}
      onChatSend={(text) => {
        setSoloChat((prev) =>
          [
            ...prev,
            {
              id: `${Date.now()}-${prev.length}`,
              name: 'Sen',
              text,
              at: Date.now(),
              self: true,
            },
          ].slice(-80),
        );
      }}
    />
  );
}

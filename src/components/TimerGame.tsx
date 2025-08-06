import { useState, useEffect, useRef } from "react";
import { supabase } from '../lib/supabase';

export default function TimerGame() {
  const [timeLeft, setTimeLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [startTime, setStartTime] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const frameRef = useRef<number>(0);

  const startGame = () => {
    const randomStart = parseFloat((Math.random() * 2 + 3).toFixed(5)); // 3 to 5 seconds
    setTimeLeft(randomStart);
    setStartTime(performance.now());
    setIsRunning(true);
    setScore(null);
    setGameOver(false);
  };

  const stopGame = async () => {
    cancelAnimationFrame(frameRef.current!);
    setIsRunning(false);

    if (timeLeft === 0) {
        setGameOver(true);
        setScore(null);
    } else {
        const finalScore = parseFloat(timeLeft.toFixed(5));
        setScore(finalScore);
        await submitScore(finalScore);
    }
    };

    const submitScore = async (score: number) => {
    // Fetch current top 20
    const { data: topScores, error } = await supabase
        .from('scores')
        .select('id, score')
        .order('score', { ascending: true }) // closer to 0 is better
        .limit(20);

    if (error) {
        console.error("Failed to fetch scores:", error);
        return;
    }

    const isTopScore =
        topScores.length < 20 || score < topScores[topScores.length - 1].score;

    if (!isTopScore) return;

    const username = prompt("You made the leaderboard! Enter your name:");

    const { error: insertError } = await supabase.from('scores').insert([
        { username, score }
    ]);

    if (insertError) {
        console.error("Failed to insert score:", insertError);
    }

    // Optional: delete extra scores to keep only top 20
    if (topScores.length === 20) {
        const worstScore = topScores[topScores.length - 1];
        await supabase.from('scores').delete().eq('id', worstScore.id);
    }
    };

  useEffect(() => {
    if (!isRunning) return;

    const update = () => {
      const elapsed = (performance.now() - startTime) / 1000;
      const newTime = Math.max(timeLeft - elapsed, 0);

      setTimeLeft(newTime);

      if (newTime > 0) {
        frameRef.current = requestAnimationFrame(update);
      } else {
        setIsRunning(false);
        setGameOver(true);
        setScore(null);
      }
    };

    frameRef.current = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frameRef.current!);
  }, [isRunning, startTime]);

  const handleScreenTap = () => {
    if (isRunning) {
      stopGame();
    } else if (!isRunning && !gameOver) {
      startGame();
    } else if (gameOver || score !== null) {
      startGame();
    }
  };

  return (
    <div
      className="flex h-full w-full flex flex-col items-center justify-center bg-white font-mono text-black select-none"
      onClick={handleScreenTap}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleScreenTap();
      }}
    >
      <div className="text-[8rem] sm:text-[12rem] font-extrabold mb-8 leading-none">
        
        {isRunning
          ? timeLeft.toFixed(5)
          : gameOver
          ? "FAILED"
          : score !== null
          ? score.toFixed(5)
          : "—"}
      </div>

      <div className="text-2xl sm:text-3xl text-gray-700 max-w-xl px-6 text-center">
        {!isRunning && !gameOver && score === null && (
          <>Tap anywhere to <strong>start</strong> the timer.</>
        )}

        {isRunning && <>Tap anywhere to <strong>stop</strong> the timer.</>}

        {gameOver && (
          <>⛔ Time ran out! Tap anywhere to <strong>try again</strong>.</>
        )}

        {!isRunning && score !== null && !gameOver && (
          <>You stopped at <strong>{score.toFixed(5)}s</strong>. Tap anywhere to <strong>play again</strong>.</>
        )}
      </div>
    </div>
  );
}

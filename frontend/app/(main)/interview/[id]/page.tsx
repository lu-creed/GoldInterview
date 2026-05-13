"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { api, NextQuestion } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useInterviewStore } from "@/lib/store";

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

export default function InterviewPage() {
  const params = useParams();
  const router = useRouter();
  const interviewId = Number(params.id);

  const [phase, setPhase] = useState<"loading" | "thinking" | "recording" | "submitting" | "done">("loading");
  const [question, setQuestion] = useState<NextQuestion | null>(null);
  const [transcript, setTranscript] = useState("");
  const [thinkCountdown, setThinkCountdown] = useState(0);
  const [questionElapsed, setQuestionElapsed] = useState(0);
  const [interviewElapsed, setInterviewElapsed] = useState(0);
  const [error, setError] = useState("");
  const [answeredCount, setAnsweredCount] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const thinkTimerRef = useRef<NodeJS.Timeout | null>(null);
  const questionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const interviewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const questionStartTimeRef = useRef<number>(0);

  const { setInterview } = useInterviewStore();

  useEffect(() => {
    setInterview(interviewId);
    startInterview();
    return () => {
      clearAllTimers();
      wsRef.current?.close();
      mediaRecorderRef.current?.stop();
    };
  }, []);

  const clearAllTimers = () => {
    if (thinkTimerRef.current) clearInterval(thinkTimerRef.current);
    if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    if (interviewTimerRef.current) clearInterval(interviewTimerRef.current);
  };

  const startInterview = async () => {
    try {
      await api.startInterview(interviewId);
      await fetchNextQuestion();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const fetchNextQuestion = async () => {
    setPhase("loading");
    setTranscript("");
    try {
      const q = await api.nextQuestion(interviewId);
      setQuestion(q);
      startThinkingPhase(q);
    } catch (e: any) {
      if (e.message.includes("time limit")) {
        handleInterviewEnd();
      } else {
        setError(e.message);
      }
    }
  };

  const startThinkingPhase = (q: NextQuestion) => {
    setPhase("thinking");
    setThinkCountdown(q.think_buffer_seconds);
    setInterviewElapsed(q.interview_elapsed_seconds);

    // 全场计时（每秒更新）
    if (!interviewTimerRef.current) {
      let elapsed = q.interview_elapsed_seconds;
      interviewTimerRef.current = setInterval(() => {
        elapsed++;
        setInterviewElapsed(elapsed);
        if (elapsed >= q.interview_max_seconds) {
          handleInterviewEnd();
        }
      }, 1000);
    }

    // 思考倒计时
    let countdown = q.think_buffer_seconds;
    thinkTimerRef.current = setInterval(() => {
      countdown--;
      setThinkCountdown(countdown);
      if (countdown <= 0) {
        if (thinkTimerRef.current) clearInterval(thinkTimerRef.current);
        startRecording(q);
      }
    }, 1000);
  };

  const startRecording = async (q: NextQuestion) => {
    setPhase("recording");
    setQuestionElapsed(0);
    questionStartTimeRef.current = Date.now();

    // 单题计时
    let elapsed = 0;
    questionTimerRef.current = setInterval(() => {
      elapsed++;
      setQuestionElapsed(elapsed);
      if (elapsed >= q.question_max_seconds) {
        handleQuestionTimeout();
      }
    }, 1000);

    // 开始麦克风录音
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        audioChunksRef.current.push(e.data);
        // 通过 WebSocket 发送音频流到 STT
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          e.data.arrayBuffer().then((buf) => wsRef.current?.send(buf));
        }
      };

      // 连接 STT WebSocket
      const ws = new WebSocket(`${WS_BASE}/ws/interview/${interviewId}/stt`);
      wsRef.current = ws;
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "partial" || data.type === "final") {
          setTranscript(data.text);
        }
      };

      recorder.start(500); // 每 500ms 发送一次音频块
    } catch (e) {
      setError("无法访问麦克风，请检查浏览器权限");
    }
  };

  const handleQuestionTimeout = useCallback(() => {
    if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    submitCurrentAnswer(true);
  }, [transcript, question]);

  const handleStopAndSubmit = () => {
    if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    submitCurrentAnswer(false);
  };

  const submitCurrentAnswer = async (isTimeout: boolean) => {
    setPhase("submitting");

    // 停止录音
    mediaRecorderRef.current?.stop();
    wsRef.current?.close();

    const durationSec = Math.floor((Date.now() - questionStartTimeRef.current) / 1000);

    try {
      await api.submitAnswer(interviewId, {
        question_index: question!.question_index,
        question_text: question!.question,
        transcript_text: transcript,
        duration_sec: durationSec,
      });
      setAnsweredCount((n) => n + 1);

      // 获取下一题
      await fetchNextQuestion();
    } catch (e: any) {
      if (e.message.includes("time limit")) {
        handleInterviewEnd();
      } else {
        setError(e.message);
      }
    }
  };

  const handleInterviewEnd = async () => {
    clearAllTimers();
    setPhase("done");
    try {
      const result = await api.completeInterview(interviewId);
      router.push(`/report/${interviewId}`);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const formatTime = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-red-500">{error}</p>
          <Button onClick={() => router.push("/prepare")}>返回</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col">
      {/* 顶部进度栏 */}
      <div className="px-6 py-4 bg-gray-800 flex items-center gap-4">
        <span className="text-yellow-400 font-bold">🏆 GoldInterview</span>
        <div className="flex-1">
          <Progress
            value={(interviewElapsed / (question?.interview_max_seconds || 3600)) * 100}
            className="h-1.5 bg-gray-700"
          />
        </div>
        <span className="text-gray-400 text-sm">{formatTime(interviewElapsed)} / 60:00</span>
        <Button
          variant="outline"
          size="sm"
          onClick={handleInterviewEnd}
          className="text-gray-400 border-gray-600 hover:text-white text-xs"
        >
          结束面试
        </Button>
      </div>

      {/* 主区域 */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        {phase === "loading" && (
          <div className="text-center text-gray-400">
            <div className="animate-spin text-4xl mb-4">⏳</div>
            <p>AI 面试官正在思考下一个问题...</p>
          </div>
        )}

        {(phase === "thinking" || phase === "recording") && question && (
          <div className="w-full max-w-2xl space-y-6">
            {/* 题目编号 */}
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-yellow-400 border-yellow-400">
                第 {question.question_index + 1} 题
              </Badge>
              <Badge variant="outline" className="text-gray-400 border-gray-600 capitalize">
                {question.interview_type}
              </Badge>
              <Badge variant="outline" className="text-gray-400 border-gray-600 capitalize">
                {question.difficulty}
              </Badge>
            </div>

            {/* 问题展示 */}
            <div className="bg-gray-800 rounded-2xl p-6">
              <p className="text-lg leading-relaxed">{question.question}</p>
            </div>

            {/* 思考倒计时 */}
            {phase === "thinking" && (
              <div className="text-center space-y-2">
                <p className="text-gray-400 text-sm">思考时间</p>
                <p className="text-5xl font-bold text-yellow-400">{thinkCountdown}</p>
                <p className="text-gray-500 text-xs">秒后自动开始录音</p>
                <Button
                  onClick={() => {
                    if (thinkTimerRef.current) clearInterval(thinkTimerRef.current);
                    startRecording(question);
                  }}
                  className="mt-4 bg-yellow-400 hover:bg-yellow-500 text-black"
                >
                  立即开始作答
                </Button>
              </div>
            )}

            {/* 录音中 */}
            {phase === "recording" && (
              <div className="space-y-4">
                {/* 录音状态 + 计时 */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse"></span>
                    <span className="text-red-400 text-sm">录音中</span>
                  </div>
                  <div className="text-gray-400 text-sm">
                    {formatTime(questionElapsed)} / {formatTime(question.question_max_seconds)}
                  </div>
                </div>
                <Progress
                  value={(questionElapsed / question.question_max_seconds) * 100}
                  className="h-1 bg-gray-700"
                />

                {/* 实时字幕 */}
                <div className="bg-gray-800 rounded-xl p-4 min-h-[80px]">
                  <p className="text-sm text-gray-300 leading-relaxed">
                    {transcript || <span className="text-gray-600 italic">正在聆听，实时字幕将显示在这里...</span>}
                  </p>
                </div>

                <Button
                  onClick={handleStopAndSubmit}
                  className="w-full h-12 bg-yellow-400 hover:bg-yellow-500 text-black font-semibold"
                >
                  完成作答，进入下一题 →
                </Button>
              </div>
            )}
          </div>
        )}

        {phase === "submitting" && (
          <div className="text-center text-gray-400">
            <div className="animate-spin text-4xl mb-4">💾</div>
            <p>保存答案中...</p>
          </div>
        )}

        {phase === "done" && (
          <div className="text-center text-gray-400">
            <div className="text-4xl mb-4">✅</div>
            <p>面试已结束，正在生成报告...</p>
          </div>
        )}
      </div>
    </div>
  );
}

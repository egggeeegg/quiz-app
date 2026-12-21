import api from "../api/index.js";
import { useExamStore } from "../stores/exam.js";

export function useAnswerSubmit() {
  const { state, answeredCount } = useExamStore();

  /* A checked question is locked for good: no more edits, only review. */
  function isLocked(i) {
    return !!(state.checks && state.checks[i]);
  }

  function selectOption(i, letter) {
    if (state.submitted || isLocked(i)) return;
    state.answers[i] = letter;
    state.checkError = "";
  }

  function toggleMulti(i, letter) {
    if (state.submitted || isLocked(i)) return;
    const cur = state.answers[i] || "";
    const s = new Set(cur.split("").filter(Boolean));
    s.has(letter) ? s.delete(letter) : s.add(letter);
    state.answers[i] = Array.from(s).sort().join("");
    state.checkError = "";
  }

  /* Judge the current question via the server snapshot. Checking locks the
     question: a wrong answer goes to the mistake book and cannot be redone. */
  async function checkCurrent(i) {
    if (state.submitted || state.checking || isLocked(i)) return;
    state.checkError = "";
    const q = state.questions[i];
    if (!q || q._placeholder) {
      state.checkError = "当前题目不可用，请重新组卷";
      return;
    }
    if (!state.sessionId) {
      state.checkError = "试卷已失效，请点右上角「开始组卷」重新组卷";
      return;
    }
    const ans = (state.answers[i] || "").trim();
    if (!ans) {
      state.checkError = "请先选择本题答案，再点「检查本题」";
      return;
    }
    state.checking = true;
    try {
      const res = await api.post("/exams/check", {
        session_id: state.sessionId,
        index: i,
        question_id: q.id,
        answer: ans,
      });
      state.checks[i] = {
        correct: !!res.data?.correct,
        answer: ans,
        correctAnswer: res.data?.correctAnswer || "",
        locked: true,
      };
    } catch (e) {
      const status = e.response?.status;
      const msg = e.response?.data?.error || e.message;
      if (status === 403) {
        /* 试卷绑定的是组卷时的账号：换号登录或登录态失效后重新登录即可 */
        state.checkError = msg + "（请用组卷时的账号重新登录，或点右上角「开始组卷」重新组卷）";
      } else if (status === 401) {
        state.checkError = "登录状态已失效，请重新登录后再试";
      } else {
        state.checkError = msg;
      }
    } finally {
      state.checking = false;
    }
  }

  async function submitExam() {
    if (state.submitted || state.loading) return;
    if (!state.sessionId) {
      alert("试卷已失效，请重新组卷");
      return;
    }
    state.loading = true;
    try {
      const res = await api.post("/exams/submit", {
        session_id: state.sessionId,
        answers: state.answers,
        exam_name: "",
      });
      const data = res.data;

      /* Correct answers only arrive after grading — hydrate the local paper for review/export. */
      if (Array.isArray(data.correctAnswers)) {
        data.correctAnswers.forEach((answer, i) => {
          if (state.questions[i]) state.questions[i].answer = answer;
        });
      }
      if (Array.isArray(data.details)) {
        data.details.forEach((d, i) => {
          if (d?.type && state.questions[i]) state.questions[i].type = d.type;
        });
      }

      state.submitted = true;
      state.examId = data.examId;
      state.examName = data.examName || "";
      state.results = { totalScore: data.totalScore, details: data.details || [] };
    } catch (e) {
      /* No client-side fallback: without the answer key we cannot grade honestly. */
      alert("提交失败: " + (e.response?.data?.error || e.message));
    } finally {
      state.loading = false;
    }
  }

  return { selectOption, toggleMulti, checkCurrent, submitExam, answeredCount };
}

<template>
  <div class="question-wrap">
    <!-- Navigation -->
    <div class="q-nav">
      <button class="btn btn-outline btn-sm" :disabled="currentIndex <= 0" @click="$emit('prev')">← 上一题</button>
      <span class="q-counter">第 {{ currentIndex + 1 }} / {{ total }} 题</span>
      <button class="btn btn-outline btn-sm" :disabled="currentIndex >= total - 1" @click="$emit('next')">下一题 →</button>
    </div>
    <!-- Question card -->
    <div class="card question-card">
      <div class="q-label">
        <span class="type-tag" :class="'type-' + typeClass">{{ question.type }}</span>
        第 {{ currentIndex + 1 }} 题
        <span v-if="!submitted && userAnswer && !checked" style="color:var(--correct)"> ✓ 已作答</span>
        <span v-if="!submitted && checked" class="lock-tag">已检查 · 已锁定</span>
        <span v-if="submitted && result" :class="'answer-badge ' + (result.correct ? 'answer-correct' : 'answer-wrong')">
          {{ result.correct ? '✓ 正确(' + (SCORING[question.type] || 1) + '分)' : '✗ 错误(0分)' }}
        </span>
      </div>
      <div class="q-text">{{ question.question }}</div>

      <!-- 判断 -->
      <div v-if="question.type === '判断' && !isPlaceholder" class="options">
        <div v-for="opt in ['对', '错']" :key="opt"
          class="option" :class="optionClass(opt)"
          @click="$emit('select', currentIndex, opt)">
          <span class="choice-letter">{{ opt }}</span>
          <span>{{ opt === '对' ? '正确' : '错误' }}</span>
        </div>
      </div>

      <!-- 单选 -->
      <div v-else-if="question.type === '单选' && !isPlaceholder" class="options">
        <div v-for="(txt, letter) in question.options" :key="letter"
          class="option" :class="optionClass(letter)"
          @click="$emit('select', currentIndex, letter)">
          <span class="choice-letter">{{ letter }}</span>
          <span>{{ txt }}</span>
        </div>
      </div>

      <!-- 多选 -->
      <div v-else-if="question.type === '多选' && !isPlaceholder" class="options">
        <div v-for="(txt, letter) in question.options" :key="letter"
          class="option" :class="optionClass(letter)"
          @click="$emit('toggle', currentIndex, letter)">
          <span class="choice-letter">{{ letter }}</span>
          <span>{{ txt }}</span>
        </div>
      </div>

      <!-- 缺失选项提示 -->
      <div v-if="showMissingNotice" class="missing-notice">⚠️ 本题选项缺失，请跳过作答</div>

      <!-- 暂无题目 -->
      <div v-if="isPlaceholder" class="q-text" style="color:var(--text-muted)">暂无题目，请联系管理员补充题库。</div>

      <!-- 单题检查：只看当前题对错，不影响整卷；检查后本题锁定不可重做 -->
      <div v-if="!submitted && !isPlaceholder" class="check-bar">
        <template v-if="checked">
          <span class="check-result" :class="checked.correct ? 'ok' : 'bad'">
            {{ checked.correct ? '✓ 本题回答正确' : '✗ 本题回答错误' }}
          </span>
          <span v-if="!checked.correct && checked.correctAnswer" class="check-answer">
            正确答案: <strong>{{ checked.correctAnswer }}</strong>
          </span>
          <span class="check-tip">{{ checked.correct ? '本题已锁定，可继续下一题' : '已加入错题集 · 本题已锁定，不能重做' }}</span>
        </template>
        <template v-else>
          <button class="btn btn-primary btn-sm btn-check" :disabled="checking" @click="$emit('check')">
            {{ checking ? '检查中...' : '检查本题' }}
          </button>
          <span class="check-tip">检查后本题锁定不可重做，答错会自动加入错题集</span>
        </template>
      </div>
      <div v-if="checkError" class="check-error">{{ checkError }}</div>

      <!-- 正确答案（提交后错误时） -->
      <div v-if="submitted && result && !result.correct && !isPlaceholder" class="review-analysis">
        正确答案: <strong>{{ question.answer }}</strong>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  question: { type: Object, required: true },
  currentIndex: Number,
  total: Number,
  userAnswer: { type: String, default: "" },
  submitted: Boolean,
  result: Object,
  checked: Object,
  checking: Boolean,
  checkError: { type: String, default: "" },
  SCORING: Object,
});

const emit = defineEmits(["select", "toggle", "check", "prev", "next"]);

const typeClass = computed(() => {
  if (props.question.type === "单选") return "type-dan";
  if (props.question.type === "多选") return "type-duo";
  if (props.question.type === "判断") return "type-pan";
  return "";
});

const isPlaceholder = computed(() => props.question._placeholder);
const showMissingNotice = computed(() => {
  return !isPlaceholder.value
    && props.question.type !== "判断"
    && Object.keys(props.question.options || {}).length === 0;
});

function optionClass(letter) {
  const ua = props.userAnswer || "";
  const sr = props.submitted && props.result;
  const ck = !props.submitted && props.checked;
  const classes = [];
  const isSelected = ua.includes(letter);

  if (isSelected && !sr && !ck) classes.push("selected");
  if (sr) {
    if ((props.question.answer || "").includes(letter)) classes.push("review-correct");
    else if (isSelected) classes.push("review-wrong");
  } else if (ck) {
    /* 已检查锁定：标出正确选项（答错时会显示正确答案）和用户所选项 */
    const rightAns = ck.correctAnswer || (ck.correct ? ua : "");
    classes.push("locked");
    if (rightAns && rightAns.includes(letter)) classes.push("review-correct");
    else if (isSelected) classes.push("review-wrong");
  }
  return classes.join(" ");
}

</script>

<style scoped>
.q-nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.q-nav .q-counter { font-size: 13px; color: var(--text-muted); }
.question-card { max-width: 720px; margin: 0 auto; }
.q-label { font-size: 13px; color: var(--text-muted); margin-bottom: 10px; }
.q-text { font-size: 16px; line-height: 1.7; margin-bottom: 16px; word-break: break-word; }
.type-tag { display: inline-block; padding: 2px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-right: 6px; }
.type-dan { background: #fff; color: #1d4ed8; border: 1px solid #dbeafe; }
.type-duo { background: #fff; color: #be185d; border: 1px solid #fce7f3; }
.type-pan { background: #fff; color: #15803d; border: 1px solid #dcfce7; }
.options { display: flex; flex-direction: column; gap: 8px; }
.option {
  display: flex; align-items: flex-start; gap: 10px; padding: 12px 16px;
  border: 1.5px solid var(--border); border-radius: 10px; cursor: pointer; transition: all .15s;
  font-size: 15px; line-height: 1.5;
}
.option:hover { border-color: var(--primary); background: #fff; }
.option.selected { border-color: var(--primary); background: #fff; }
.option .choice-letter { background: #fff;
  flex-shrink: 0; width: 24px; height: 24px; border-radius: 50%;
  background: var(--border); display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 600; color: var(--text-muted);
}
.option.selected .choice-letter { background: #fff; color: var(--primary); border: 1.5px solid var(--primary); }
.option.review-correct { border-color: #22c55e; background: #fff; }
.option.review-correct .choice-letter { background: #fff; color: #22c55e; border: 1.5px solid #22c55e; }
.option.review-wrong { border-color: #ef4444; background: #fff; }
.option.review-wrong .choice-letter { background: #fff; color: #ef4444; border: 1.5px solid #ef4444; }
.option.locked { pointer-events: none; cursor: default; }
.answer-badge { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 6px; font-size: 13px; font-weight: 500; }
.answer-correct { background: #fff; color: #15803d; border: 1px solid #86efac; }
.answer-wrong { background: #fff; color: #dc2626; border: 1px solid #fca5a5; }
.review-analysis { margin-top: 8px; padding: 8px 12px; background: #fff; border: 1px solid var(--border); border-radius: 6px; font-size: 13px; color: var(--text-muted); }
.missing-notice { padding: 12px; text-align: center; color: var(--text-muted); border: 1px dashed var(--border); border-radius: 8px; margin-top: 8px; }
.check-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--border); }
.check-result { padding: 4px 12px; border-radius: 6px; font-size: 13px; font-weight: 600; }
.check-result.ok { color: #15803d; border: 1px solid #86efac; background: #f0fdf4; }
.check-result.bad { color: #dc2626; border: 1px solid #fca5a5; background: #fef2f2; }
.check-tip { font-size: 12px; color: var(--text-muted); }
.btn-check { min-width: 96px; }
.check-answer { font-size: 13px; color: #15803d; }
.check-answer strong { font-weight: 700; }
.lock-tag { display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: 10px; font-size: 12px; color: #92400e; background: #fef3c7; border: 1px solid #fde68a; }
.check-error { margin-top: 10px; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #b45309; background: #fffbeb; border: 1px solid #fde68a; }
</style>
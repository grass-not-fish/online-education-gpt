/** 题库支持的客观题类型。 */
export type QuestionType = 'single-choice' | 'multiple-choice'
/** 考试在发布流程中的状态。 */
export type ExamStatus = 'draft' | 'published' | 'ended'

/** 选择题中的单个候选项。 */
export interface QuestionOption {
  id: string
  label: string
  content: string
}

/** 单选和多选题共享的题干与评分字段。 */
interface QuestionBase {
  id: string
  prompt: string
  options: QuestionOption[]
  explanation: string
  score: number
  enabled: boolean
  createdAt: string
}

/** 正确答案严格为一个选项的单选题。 */
export interface SingleChoiceQuestion extends QuestionBase {
  type: 'single-choice'
  correctAnswer: [string]
}

/** 正确答案至少包含两个选项的多选题。 */
export interface MultipleChoiceQuestion extends QuestionBase {
  type: 'multiple-choice'
  correctAnswer: [string, string, ...string[]]
}

/** 以 type 字段约束正确答案数量的题目联合类型。 */
export type Question = SingleChoiceQuestion | MultipleChoiceQuestion

/** 组卷时冻结的题目内容和分值快照。 */
export interface ExamQuestionSnapshot extends QuestionBase {
  type: QuestionType
  correctAnswer: string[]
}

/** 一场考试的配置与题目快照集合。 */
export interface Exam {
  id: string
  title: string
  description: string
  durationMinutes: number
  passScore: number
  totalScore: number
  status: ExamStatus
  questions: ExamQuestionSnapshot[]
  createdAt: string
}

/** 用户唯一一次正式交卷产生的考试记录。 */
export interface ExamAttempt {
  id: string
  examId: string
  userId: string
  answers: Record<string, string[]>
  score: number
  passed: boolean
  submittedAt: string
}

/** 用户答卷按题目 ID 保存所选选项 ID。 */
export type ExamAnswers = Record<string, string[]>

/** 单题评分明细，用于交卷后的即时解析。 */
export interface ExamQuestionResult {
  questionId: string
  answer: string[]
  correctAnswer: string[]
  score: number
  maxScore: number
  correct: boolean
}

/** 一次答卷的即时评分结果。 */
export interface ExamResult {
  score: number
  totalScore: number
  passed: boolean
  details: ExamQuestionResult[]
}

import mongoose, { Schema, Document } from 'mongoose';

export interface ITimelinePoint {
  sec: number;
  wpm: number;
  raw: number;
  errors: number;
}

export interface ITypedWordEntry {
  word: string;
  correct: boolean;
}

export interface ITestResult extends Document {
  user: mongoose.Types.ObjectId;
  wpm: number;
  rawWpm?: number;
  accuracy: number;
  consistency?: number;
  correctCount: number;
  totalWords: number;
  duration: number;
  mode?: string;
  rows: string[];
  cia?: { c: number; i: number; a: number };
  timeline?: ITimelinePoint[];
  typedWords?: ITypedWordEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const timelinePointSchema = new Schema<ITimelinePoint>(
  {
    sec: { type: Number, required: true, min: 0 },
    wpm: { type: Number, required: true, min: 0 },
    raw: { type: Number, required: true, min: 0 },
    errors: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const typedWordSchema = new Schema<ITypedWordEntry>(
  {
    word: { type: String, required: true },
    correct: { type: Boolean, required: true },
  },
  { _id: false }
);

const testResultSchema = new Schema<ITestResult>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    wpm: {
      type: Number,
      required: true,
      min: 0,
      max: 350,
    },
    rawWpm: {
      type: Number,
      min: 0,
      max: 450,
    },
    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    consistency: {
      type: Number,
      min: 0,
      max: 100,
    },
    correctCount: {
      type: Number,
      required: true,
      min: 0,
    },
    totalWords: {
      type: Number,
      required: true,
      min: 0,
    },
    duration: {
      type: Number,
      required: true,
      min: 1,
      max: 3600,
    },
    mode: {
      type: String,
      default: 'words',
      enum: ['words', 'file', 'random-sentences', 'multiplayer', 'ranked'],
    },
    rows: [
      {
        type: String,
      },
    ],
    cia: {
      c: { type: Number, default: 0 },
      i: { type: Number, default: 0 },
      a: { type: Number, default: 0 },
    },
    timeline: {
      type: [timelinePointSchema],
      default: undefined,
    },
    typedWords: {
      type: [typedWordSchema],
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

testResultSchema.index({ user: 1, createdAt: -1 });
testResultSchema.index({ wpm: -1, accuracy: -1 });

export default mongoose.model<ITestResult>('TestResult', testResultSchema);

import { create } from 'zustand';

export interface SimpleTopicEditorParams {
  topicId?: string | null;
  initialTitle?: string;
  initialSubject?: string;
  initialMins?: number;
}

interface ModalHostState {
  typingLogVisible: boolean;
  settingsVisible: boolean;
  notesOpen: boolean;
  progressOpen: boolean;
  classTestVisible: boolean;
  classTestMilestoneId: string | null;
  topicEditorVisible: boolean;
  topicEditorParams: SimpleTopicEditorParams;

  openTypingLog: () => void;
  closeTypingLog: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openNotes: () => void;
  closeNotes: () => void;
  openProgress: () => void;
  closeProgress: () => void;
  openClassTest: (milestoneId?: string | null) => void;
  closeClassTest: () => void;
  openTopicEditor: (params?: SimpleTopicEditorParams) => void;
  closeTopicEditor: () => void;
}

const EMPTY_TOPIC_EDITOR: SimpleTopicEditorParams = {};

export const useModalHostStore = create<ModalHostState>((set) => ({
  typingLogVisible: false,
  settingsVisible: false,
  notesOpen: false,
  progressOpen: false,
  classTestVisible: false,
  classTestMilestoneId: null,
  topicEditorVisible: false,
  topicEditorParams: EMPTY_TOPIC_EDITOR,

  openTypingLog: () => set({ typingLogVisible: true }),
  closeTypingLog: () => set({ typingLogVisible: false }),
  openSettings: () => set({ settingsVisible: true }),
  closeSettings: () => set({ settingsVisible: false }),
  openNotes: () => set({ notesOpen: true }),
  closeNotes: () => set({ notesOpen: false }),
  openProgress: () => set({ progressOpen: true }),
  closeProgress: () => set({ progressOpen: false }),
  openClassTest: (milestoneId = null) =>
    set({ classTestVisible: true, classTestMilestoneId: milestoneId ?? null }),
  closeClassTest: () => set({ classTestVisible: false, classTestMilestoneId: null }),
  openTopicEditor: (params = EMPTY_TOPIC_EDITOR) =>
    set({ topicEditorVisible: true, topicEditorParams: params }),
  closeTopicEditor: () =>
    set({ topicEditorVisible: false, topicEditorParams: EMPTY_TOPIC_EDITOR }),
}));

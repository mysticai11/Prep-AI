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
  editScheduleVisible: boolean;
  batchPlannerVisible: boolean;
  classTestVisible: boolean;
  topicEditorVisible: boolean;
  topicEditorParams: SimpleTopicEditorParams;

  openTypingLog: () => void;
  closeTypingLog: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openEditSchedule: () => void;
  closeEditSchedule: () => void;
  openBatchPlanner: () => void;
  closeBatchPlanner: () => void;
  openClassTest: () => void;
  closeClassTest: () => void;
  openTopicEditor: (params?: SimpleTopicEditorParams) => void;
  closeTopicEditor: () => void;
}

const EMPTY_TOPIC_EDITOR: SimpleTopicEditorParams = {};

export const useModalHostStore = create<ModalHostState>((set) => ({
  typingLogVisible: false,
  settingsVisible: false,
  editScheduleVisible: false,
  batchPlannerVisible: false,
  classTestVisible: false,
  topicEditorVisible: false,
  topicEditorParams: EMPTY_TOPIC_EDITOR,

  openTypingLog: () => set({ typingLogVisible: true }),
  closeTypingLog: () => set({ typingLogVisible: false }),
  openSettings: () => set({ settingsVisible: true }),
  closeSettings: () => set({ settingsVisible: false }),
  openEditSchedule: () => set({ editScheduleVisible: true }),
  closeEditSchedule: () => set({ editScheduleVisible: false }),
  openBatchPlanner: () => set({ batchPlannerVisible: true }),
  closeBatchPlanner: () => set({ batchPlannerVisible: false }),
  openClassTest: () => set({ classTestVisible: true }),
  closeClassTest: () => set({ classTestVisible: false }),
  openTopicEditor: (params = EMPTY_TOPIC_EDITOR) =>
    set({ topicEditorVisible: true, topicEditorParams: params }),
  closeTopicEditor: () =>
    set({ topicEditorVisible: false, topicEditorParams: EMPTY_TOPIC_EDITOR }),
}));

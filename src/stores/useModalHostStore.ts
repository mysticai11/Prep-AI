import { create } from 'zustand';
import type { DbStudyBlockRow } from '../db/repository';
import type { PlanPointItem } from '../core/studyPlanEngine';

export interface FocusModalParams {
  block: DbStudyBlockRow | null;
  onFinishedBlock?: (blockId: string, allDayDone: boolean, dayIndex: number) => void;
}

export interface AddStudyModalParams {
  initialSubject?: string | null;
  initialTopicId?: string | null;
  initialTargetDateIso?: string | null;
  initialPickedPoints?: PlanPointItem[] | null;
  initialStep?: 1 | 2 | 3 | null;
  initialPlanName?: string | null;
  initialAsClassTest?: boolean;
  onWriteOwn?: () => void;
}

interface ModalHostState {
  focusVisible: boolean;
  focusParams: FocusModalParams;
  addStudyVisible: boolean;
  addStudyParams: AddStudyModalParams;
  examSheetVisible: boolean;
  profileVisible: boolean;
  importVisible: boolean;
  typingLogVisible: boolean;

  openFocus: (params?: FocusModalParams) => void;
  closeFocus: () => void;
  openAddStudy: (params?: AddStudyModalParams) => void;
  closeAddStudy: () => void;
  openExamSheet: () => void;
  closeExamSheet: () => void;
  openProfile: () => void;
  closeProfile: () => void;
  openImport: () => void;
  closeImport: () => void;
  openTypingLog: () => void;
  closeTypingLog: () => void;
}

const EMPTY_FOCUS: FocusModalParams = { block: null };
const EMPTY_ADD_STUDY: AddStudyModalParams = {};

export const useModalHostStore = create<ModalHostState>((set) => ({
  focusVisible: false,
  focusParams: EMPTY_FOCUS,
  addStudyVisible: false,
  addStudyParams: EMPTY_ADD_STUDY,
  examSheetVisible: false,
  profileVisible: false,
  importVisible: false,
  typingLogVisible: false,

  openFocus: (params = EMPTY_FOCUS) => set({ focusVisible: true, focusParams: params }),
  closeFocus: () => set({ focusVisible: false }),
  openAddStudy: (params = EMPTY_ADD_STUDY) =>
    set({ addStudyVisible: true, addStudyParams: params }),
  closeAddStudy: () => set({ addStudyVisible: false, addStudyParams: EMPTY_ADD_STUDY }),
  openExamSheet: () => set({ examSheetVisible: true }),
  closeExamSheet: () => set({ examSheetVisible: false }),
  openProfile: () => set({ profileVisible: true }),
  closeProfile: () => set({ profileVisible: false }),
  openImport: () => set({ importVisible: true }),
  closeImport: () => set({ importVisible: false }),
  openTypingLog: () => set({ typingLogVisible: true }),
  closeTypingLog: () => set({ typingLogVisible: false }),
}));

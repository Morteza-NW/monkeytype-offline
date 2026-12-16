import { JSXElement } from "solid-js";

import { AlertsModal } from "./alerts/AlertsModal";
import { CommandlineModal } from "./CommandlineModal";
import { CustomTestDurationModal } from "./CustomTestDurationModal";
import { CustomTextModal } from "./CustomTextModal";
import { CustomWordAmountModal } from "./CustomWordAmountModal";
import { EditResultTagsModal } from "./EditResultTagsModal";
import { LastSignedOutResultModal } from "./LastSignedOutResultModal";
import { MobileTestConfigModal } from "./MobileTestConfigModal";
import { PbTablesModal } from "./PbTablesModal";
import { PractiseWordsModal } from "./PractiseWordsModal";
import { AddPresetModal } from "./preset/AddPresetModal";
import { EditPresetModal } from "./preset/EditPresetModal";
import { QuoteRateModal } from "./QuoteRateModal";
import { QuoteSearchModal } from "./QuoteSearchModal";
import { ShareTestSettings } from "./ShareTestSettings";
import { SimpleModal } from "./SimpleModal";
import { StreakHourOffsetModal } from "./StreakHourOffsetModal";
import { TheRestModal } from "./TheRestModal";

export function Modals(): JSXElement {
  return (
    <>
      <CommandlineModal />
      <AlertsModal />
      <SimpleModal />
      <CustomTextModal />
      <QuoteRateModal />
      <QuoteSearchModal />
      <CustomTestDurationModal />
      <CustomWordAmountModal />
      <PbTablesModal />
      <PractiseWordsModal />
      <ShareTestSettings />
      <MobileTestConfigModal />
      <AddPresetModal />
      <EditPresetModal />
      <LastSignedOutResultModal />
      <StreakHourOffsetModal />
      <EditResultTagsModal />
      <TheRestModal />
    </>
  );
}

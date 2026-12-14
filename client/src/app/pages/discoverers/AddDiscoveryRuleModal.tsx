import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@patternfly/react-core";

import {
  CustomRuleSourceFields,
  type RepositoryFields,
  isValidRepository,
  repositoryReference,
} from "./CustomRuleSourceFields";
import { type SetGroup } from "./RuleSetsTable";
import { useRuleUpload } from "./RuleUploads";
import type { CustomRule } from "./data";

export function AddDiscoveryRuleModal({
  used,
  onClose,
  onSave,
}: {
  used: string[];
  onClose: () => void;
  onSave: (rules: CustomRule[], reference?: SetGroup) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<RepositoryFields>({
    customRuleRepository: "",
    customRuleBranch: "",
    repositoryType: "Git",
  });
  const [tab, setTab] = useState<string | number>("repository");
  const url = draft.customRuleRepository.trim();
  const { fields, canAdd, addRules } = useRuleUpload(used, onSave);

  return (
    <Modal
      isOpen
      variant="large"
      onClose={onClose}
      aria-label={t("discoverers.addCustomRule")}
    >
      <ModalHeader title={t("discoverers.addCustomRule")} />
      <ModalBody>
        <CustomRuleSourceFields
          draft={draft}
          tab={tab}
          onTab={setTab}
          manualContent={fields}
          onRepositoryChange={(key, value) =>
            setDraft((current) => ({ ...current, [key]: value }))
          }
        />
      </ModalBody>
      <ModalFooter>
        <Button
          isDisabled={tab === "manual" ? !canAdd : !isValidRepository(url)}
          onClick={() => {
            if (tab === "manual") addRules();
            else onSave([], repositoryReference(draft));
          }}
        >
          {t("terms.add")}
        </Button>
        <Button variant="link" onClick={onClose}>
          {t("actions.cancel")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

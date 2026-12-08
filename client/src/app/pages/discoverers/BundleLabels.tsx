import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  DescriptionListDescription,
  DescriptionListTerm,
  Form,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@patternfly/react-core";
import { PencilAltIcon } from "@patternfly/react-icons";

import { MetadataLabels, type SetGroup } from "./BundleRuleSets";
import { DiscoveryLabelFields } from "./DiscoveryLabelFields";
import { selectableLabels } from "./data";
export function BundleLabels({
  labels,
  excluded,
  groups,
  canEdit,
  direct,
  onSave,
}: {
  labels: string[];
  excluded: string[];
  groups: SetGroup[];
  canEdit: boolean;
  direct?: boolean;
  onSave: (labels: string[], excluded: string[]) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [omit, setOmit] = useState<string[]>([]);
  return (
    <>
      <DescriptionListTerm>
        <div className="discovery-labels-heading">
          {t(direct ? "discoverers.labelSelector" : "discoverers.labels")}
          {canEdit && (
            <Button
              variant="link"
              isInline
              icon={<PencilAltIcon />}
              aria-label={t("discoverers.editLabels")}
              onClick={() => {
                setDraft(labels);
                setOmit(excluded);
              }}
            >
              {t("actions.edit")}
            </Button>
          )}
        </div>
      </DescriptionListTerm>
      <DescriptionListDescription>
        <MetadataLabels labels={labels} />
        {excluded.length > 0 && (
          <div>
            {t("discoveryRules.excludedRuleLabels")}{" "}
            <MetadataLabels labels={excluded} />
          </div>
        )}
      </DescriptionListDescription>
      {draft && (
        <Modal
          isOpen
          variant="medium"
          onClose={() => setDraft(null)}
          aria-label={t("discoverers.editLabels")}
        >
          <ModalHeader title={t("discoverers.editLabels")} />
          <ModalBody>
            <Form>
              <DiscoveryLabelFields
                groups={groups}
                options={selectableLabels}
                labels={draft}
                excluded={omit}
                onLabels={setDraft}
                onExcluded={setOmit}
              />
            </Form>
          </ModalBody>
          <ModalFooter>
            <Button
              onClick={() => {
                onSave(draft, omit);
                setDraft(null);
              }}
            >
              {t("actions.save")}
            </Button>
            <Button variant="link" onClick={() => setDraft(null)}>
              {t("actions.cancel")}
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </>
  );
}

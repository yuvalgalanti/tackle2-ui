import { useState } from "react";
import { dump, loadAll } from "js-yaml";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Button,
  FileUpload,
  Form,
  FormGroup,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  TextArea,
  TextInput,
} from "@patternfly/react-core";

import type { CustomRule } from "./data";
export function parseRuleFile(name: string, content: string): CustomRule[] {
  if (!/\.ya?ml$/i.test(name)) throw new Error(name);
  const docs = loadAll(content).flatMap((doc) =>
    Array.isArray(doc) ? doc : [doc]
  );
  if (!docs.length) throw new Error(name);
  return docs.map((doc) => {
    const id = doc?.ruleID ?? doc?.id;
    if (
      typeof id !== "string" ||
      !id.trim() ||
      !doc.when ||
      (doc.labels &&
        (!Array.isArray(doc.labels) ||
          doc.labels.some((v: unknown) => typeof v !== "string")))
    )
      throw new Error(name);
    const tag = doc.tag ?? doc.then?.addTag;
    const issue = doc.message ?? doc.then?.issue;
    if (!tag && !issue) throw new Error(name);
    return {
      id,
      description: String(doc.description ?? id),
      labels: doc.labels ?? [],
      method: Object.keys(doc.when)[0] ?? "YAML",
      condition: dump(doc.when).trim(),
      outcome: String(issue ?? tag),
      outcomeType: issue ? "Issue" : "Tag",
      definition: doc,
      source: "Uploaded YAML",
      fileName: name,
    };
  });
}
export function useRuleUpload(
  used: string[],
  onAdd: (rules: CustomRule[]) => void
) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [filename, setFilename] = useState("");
  const [yaml, setYaml] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function addRules() {
    try {
      const rules = parseRuleFile(filename || "rules.yaml", yaml);
      const ids = new Set(used);
      for (const rule of rules) {
        if (ids.has(rule.id)) throw new Error(rule.id);
        ids.add(rule.id);
      }
      onAdd(
        rules.map((rule) => ({
          ...rule,
          fileName: filename || rules[0].id + ".yaml",
          sourceName: name.trim(),
          sourceDescription: description.trim(),
        }))
      );
    } catch (e) {
      setError(
        t("discoverers.invalidUpload", {
          reason: e instanceof Error ? e.message : "YAML",
        })
      );
    }
  }
  const fields = (
    <Form className="discovery-step-form">
      <FormGroup label={t("terms.name")} fieldId="manual-rule-name">
        <TextInput
          id="manual-rule-name"
          value={name}
          onChange={(_, value) => setName(value)}
        />
      </FormGroup>
      <FormGroup
        label={t("discoveryRules.description")}
        fieldId="manual-rule-description"
      >
        <TextArea
          id="manual-rule-description"
          value={description}
          onChange={(_, value) => setDescription(value)}
        />
      </FormGroup>
      <FormGroup
        label={t("discoveryRules.ruleYaml")}
        isRequired
        fieldId="manual-rule-yaml"
      >
        <FileUpload
          id="manual-rule-yaml"
          aria-label={t("discoveryRules.ruleYaml")}
          type="text"
          isRequired
          allowEditingUploadedText
          value={yaml}
          filename={filename}
          filenamePlaceholder={t("discoveryRules.uploadYaml")}
          browseButtonText={t("discoveryRules.upload")}
          isDisabled={busy}
          isLoading={busy}
          dropzoneProps={{
            accept: { "text/yaml": [".yml", ".yaml"] },
            disabled: busy,
            onDropRejected: () => setError(t("discoverers.yamlOnly")),
          }}
          onReadStarted={(_, file) => {
            setBusy(true);
            setFilename(file.name);
            setError("");
          }}
          onReadFinished={() => setBusy(false)}
          onReadFailed={(_, reason) =>
            setError(t("discoverers.invalidUpload", { reason: reason.message }))
          }
          onDataChange={(_, value) => setYaml(value)}
          onTextChange={(_, value) => {
            setYaml(value);
            setError("");
          }}
          onClearClick={() => {
            setYaml("");
            setFilename("");
            setError("");
          }}
        />
      </FormGroup>
      {error && <Alert isInline variant="danger" title={error} />}
    </Form>
  );
  return { fields, canAdd: !busy && !!yaml.trim(), addRules };
}

export function RuleUploads({
  used,
  onClose,
  onAdd,
}: {
  used: string[];
  onClose: () => void;
  onAdd: (rules: CustomRule[]) => void;
}) {
  const { t } = useTranslation();
  const { fields, canAdd, addRules } = useRuleUpload(used, onAdd);
  return (
    <Modal
      isOpen
      variant="medium"
      onClose={onClose}
      aria-label={t("discoverers.addFiles")}
    >
      <ModalHeader title={t("discoverers.addFiles")} />
      <ModalBody>{fields}</ModalBody>
      <ModalFooter>
        <Button isDisabled={!canAdd} onClick={addRules}>
          {t("terms.add")}
        </Button>
        <Button variant="link" onClick={onClose}>
          {t("actions.cancel")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

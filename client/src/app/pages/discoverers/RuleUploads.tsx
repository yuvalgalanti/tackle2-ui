import { useState } from "react";
import { dump, loadAll } from "js-yaml";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  MultipleFileUpload,
  MultipleFileUploadMain,
} from "@patternfly/react-core";
import { UploadIcon } from "@patternfly/react-icons";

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
  const [pending, setPending] = useState<CustomRule[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function read(files: File[]) {
    setBusy(true);
    setError("");
    try {
      const parsed = (
        await Promise.all(
          files.map(async (f) => parseRuleFile(f.name, await f.text()))
        )
      ).flat();
      const ids = new Set([...used, ...pending.map((r) => r.id)]);
      for (const rule of parsed) {
        if (ids.has(rule.id)) throw new Error(rule.id);
        ids.add(rule.id);
      }
      setPending([...pending, ...parsed]);
    } catch (e) {
      setError(
        t("discoverers.invalidUpload", {
          reason: e instanceof Error ? e.message : "YAML",
        })
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      isOpen
      variant="medium"
      onClose={onClose}
      aria-label={t("discoverers.addFiles")}
    >
      <ModalHeader title={t("discoverers.addFiles")} />
      <ModalBody>
        <MultipleFileUpload
          disabled={busy}
          onFileDrop={(_, files) => void read(files)}
          dropzoneProps={{
            accept: { "text/yaml": [".yml", ".yaml"] },
            onDropRejected: () => setError(t("discoverers.yamlOnly")),
          }}
        >
          <MultipleFileUploadMain
            titleIcon={<UploadIcon />}
            titleText={t("discoverers.dropFiles")}
            infoText={t("discoverers.yamlOnly")}
          />
        </MultipleFileUpload>
        {error && <Alert isInline variant="danger" title={error} />}
        <ul>
          {[...new Set(pending.map((r) => r.fileName))].map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </ModalBody>
      <ModalFooter>
        <Button
          isDisabled={busy || !pending.length}
          onClick={() => onAdd(pending)}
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

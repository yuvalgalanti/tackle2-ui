import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as yup from "yup";
import {
  Button,
  DescriptionListDescription,
  DescriptionListTerm,
  Form,
  FormGroup,
  Label,
  LabelGroup,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  TextInput,
} from "@patternfly/react-core";
import { PencilAltIcon } from "@patternfly/react-icons";

const schema = yup.object({
  labels: yup.array().of(yup.string().defined()).defined(),
  input: yup.string().defined(),
});
export const BundleLabels = ({
  labels,
  canEdit,
  direct = false,
  onSave,
}: {
  labels: string[];
  canEdit: boolean;
  direct?: boolean;
  onSave: (labels: string[]) => void;
}) => {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  const { control, reset, setValue, getValues, handleSubmit } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { labels, input: "" },
  });
  const draft = useWatch({ control, name: "labels" });
  const addLabel = () => {
    const value = getValues("input").trim();
    if (value)
      setValue("labels", [...new Set([...getValues("labels"), value])]);
    setValue("input", "");
  };
  return (
    <>
      <DescriptionListTerm>
        <div className="discovery-labels-heading">
          <span>{t("discoverers.labels")}</span>
          {canEdit && (
            <Button
              variant="link"
              isInline
              icon={<PencilAltIcon />}
              iconPosition="right"
              aria-label={t("discoverers.editLabels")}
              onClick={() => {
                reset({ labels, input: "" });
                setOpen(true);
              }}
            >
              {t("actions.edit")}
            </Button>
          )}
        </div>
      </DescriptionListTerm>
      <DescriptionListDescription>
        <LabelGroup>
          {labels.map((label) => (
            <Label key={label} color="blue">
              {label}
            </Label>
          ))}
        </LabelGroup>
        {labels.length === 0 && t("discoverers.noLabels")}
      </DescriptionListDescription>
      {isOpen && (
        <Modal
          isOpen
          variant="small"
          onClose={() => setOpen(false)}
          aria-labelledby="bundle-labels-title"
        >
          <ModalHeader
            title={t("discoverers.editLabels")}
            titleIconVariant={undefined}
            labelId="bundle-labels-title"
            description={t(
              direct
                ? "discoverers.editDirectLabelsHelp"
                : "discoverers.editLabelsHelp"
            )}
          />
          <ModalBody>
            <Form
              id="bundle-labels-form"
              onSubmit={handleSubmit((values) => {
                onSave([
                  ...new Set(
                    [...values.labels, values.input.trim()].filter(Boolean)
                  ),
                ]);
                setOpen(false);
              })}
            >
              <FormGroup
                label={t("discoverers.labels")}
                fieldId="bundle-label-input"
              >
                <div className="discovery-labels-editor">
                  <LabelGroup>
                    {draft.map((label) => (
                      <Label
                        key={label}
                        color="blue"
                        onClose={() =>
                          setValue(
                            "labels",
                            draft.filter((item) => item !== label)
                          )
                        }
                        closeBtnAriaLabel={t("discoverers.removeLabel", {
                          label,
                        })}
                      >
                        {label}
                      </Label>
                    ))}
                  </LabelGroup>
                  <Controller
                    control={control}
                    name="input"
                    render={({ field }) => (
                      <TextInput
                        id="bundle-label-input"
                        aria-label={t("discoverers.newLabel")}
                        placeholder={t("discoverers.newLabelPlaceholder")}
                        value={field.value}
                        onChange={(_, value) => field.onChange(value)}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        autoFocus
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            addLabel();
                          }
                        }}
                      />
                    )}
                  />
                </div>
              </FormGroup>
            </Form>
          </ModalBody>
          <ModalFooter>
            <Button type="submit" form="bundle-labels-form">
              {t("actions.save")}
            </Button>
            <Button variant="link" onClick={() => setOpen(false)}>
              {t("actions.cancel")}
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </>
  );
};

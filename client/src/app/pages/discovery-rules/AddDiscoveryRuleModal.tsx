import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as yup from "yup";
import {
  ActionGroup,
  Button,
  FileUpload,
  Form,
  FormGroup,
  FormSelect,
  FormSelectOption,
  Modal,
  ModalBody,
  ModalHeader,
  Radio,
  TextArea,
  TextInput,
} from "@patternfly/react-core";

export type NewDiscoveryRule = {
  name: string;
  description: string;
  provider: string;
  source: "manual" | "repository";
  yaml: string;
  repository: string;
  repositoryType: string;
  branch: string;
  rootPath: string;
  associatedCredentials: string;
  imageName: string;
};

const schema: yup.SchemaOf<NewDiscoveryRule> = yup.object({
  name: yup.string().trim().min(3).required(),
  description: yup.string().defined(),
  provider: yup.string().required(),
  source: yup
    .mixed<"manual" | "repository">()
    .oneOf(["manual", "repository"])
    .required(),
  yaml: yup
    .string()
    .when("source", { is: "manual", then: yup.string().required() })
    .defined(),
  repository: yup
    .string()
    .when("source", { is: "repository", then: yup.string().url().required() })
    .defined(),
  repositoryType: yup.string().defined(),
  branch: yup.string().defined(),
  rootPath: yup.string().defined(),
  associatedCredentials: yup.string().defined(),
  imageName: yup.string().defined(),
});

export const AddDiscoveryRuleModal = ({
  isOpen,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (rule: NewDiscoveryRule) => void;
}) => {
  const { t } = useTranslation();
  const [yamlFilename, setYamlFilename] = useState("");
  const [imageFilename, setImageFilename] = useState("");
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewDiscoveryRule>({
    resolver: yupResolver(schema),
    defaultValues: {
      name: "",
      description: "",
      provider: "Java",
      source: "manual",
      yaml: "",
      repository: "",
      repositoryType: "git",
      branch: "",
      rootPath: "",
      associatedCredentials: "",
      imageName: "",
    },
  });
  const source = useWatch({ control, name: "source" });
  const close = () => {
    reset();
    setYamlFilename("");
    setImageFilename("");
    onClose();
  };
  return (
    <Modal
      id="add-discovery-rule-modal"
      variant="medium"
      isOpen={isOpen}
      onClose={close}
    >
      <ModalHeader title={t("discoveryRules.addRule")} />
      <ModalBody>
        <Form
          onSubmit={handleSubmit((values) => {
            onSave(values);
            close();
          })}
        >
          <FormGroup
            label={t("discoveryRules.name")}
            isRequired
            fieldId="discovery-rule-name"
          >
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <TextInput
                  id="discovery-rule-name"
                  value={field.value}
                  onChange={(_, value) => field.onChange(value)}
                  validated={errors.name ? "error" : "default"}
                />
              )}
            />
          </FormGroup>
          <FormGroup
            label={t("discoveryRules.description")}
            fieldId="discovery-rule-description"
          >
            <Controller
              control={control}
              name="description"
              render={({ field }) => (
                <TextArea
                  id="discovery-rule-description"
                  value={field.value}
                  onChange={(_, value) => field.onChange(value)}
                />
              )}
            />
          </FormGroup>
          <FormGroup
            label={t("discoveryRules.provider")}
            fieldId="discovery-rule-provider"
          >
            <Controller
              control={control}
              name="provider"
              render={({ field }) => (
                <FormSelect
                  id="discovery-rule-provider"
                  value={field.value}
                  onChange={(_, value) => field.onChange(value)}
                >
                  <FormSelectOption value="Java" label="Java" />
                  <FormSelectOption value="Golang" label="Golang" />
                  <FormSelectOption value="TypeScript" label="TypeScript" />
                  <FormSelectOption value="Python" label="Python" />
                  <FormSelectOption value="C#" label="C#" />
                </FormSelect>
              )}
            />
          </FormGroup>
          <FormGroup
            label={t("discoveryRules.image")}
            fieldId="discovery-rule-image"
          >
            <Controller
              control={control}
              name="imageName"
              render={({ field }) => (
                <FileUpload
                  id="discovery-rule-image"
                  value={field.value}
                  filename={imageFilename}
                  filenamePlaceholder={t("discoveryRules.uploadImage")}
                  browseButtonText={t("discoveryRules.upload")}
                  dropzoneProps={{
                    accept: {
                      "image/png": [".png"],
                      "image/jpeg": [".jpeg", ".jpg"],
                    },
                  }}
                  onFileInputChange={(_, file) => {
                    setImageFilename(file.name);
                    field.onChange(file.name);
                  }}
                  onClearClick={() => {
                    setImageFilename("");
                    field.onChange("");
                  }}
                />
              )}
            />
          </FormGroup>
          <FormGroup
            label={t("discoveryRules.customRules")}
            isRequired
            fieldId="discovery-rule-source"
          >
            <Controller
              control={control}
              name="source"
              render={({ field }) => (
                <>
                  <Radio
                    id="discovery-rule-manual"
                    name="discovery-rule-source"
                    label={t("discoveryRules.uploadManually")}
                    isChecked={field.value === "manual"}
                    onChange={() => field.onChange("manual")}
                  />
                  <Radio
                    id="discovery-rule-repository"
                    name="discovery-rule-source"
                    label={t("discoveryRules.fromRepository")}
                    isChecked={field.value === "repository"}
                    onChange={() => field.onChange("repository")}
                  />
                </>
              )}
            />
          </FormGroup>
          {source === "manual" ? (
            <FormGroup
              label={t("discoveryRules.ruleYaml")}
              isRequired
              fieldId="discovery-rule-yaml"
            >
              <Controller
                control={control}
                name="yaml"
                render={({ field }) => (
                  <FileUpload
                    id="discovery-rule-yaml"
                    type="text"
                    value={field.value}
                    filename={yamlFilename}
                    filenamePlaceholder={t("discoveryRules.uploadYaml")}
                    browseButtonText={t("discoveryRules.upload")}
                    onFileInputChange={async (_, file) => {
                      setYamlFilename(file.name);
                      field.onChange(await file.text());
                    }}
                    onDataChange={(_, value) => field.onChange(value)}
                    onClearClick={() => {
                      setYamlFilename("");
                      field.onChange("");
                    }}
                    validated={errors.yaml ? "error" : "default"}
                  />
                )}
              />
            </FormGroup>
          ) : (
            <>
              <FormGroup
                label={t("discoveryRules.repositoryType")}
                isRequired
                fieldId="discovery-rule-repository-type"
              >
                <Controller
                  control={control}
                  name="repositoryType"
                  render={({ field }) => (
                    <FormSelect
                      id="discovery-rule-repository-type"
                      value={field.value}
                      onChange={(_, value) => field.onChange(value)}
                    >
                      <FormSelectOption value="git" label="Git" />
                      <FormSelectOption value="svn" label="Subversion" />
                    </FormSelect>
                  )}
                />
              </FormGroup>
              {(
                [
                  ["repository", "sourceRepository"],
                  ["branch", "branch"],
                  ["rootPath", "rootPath"],
                ] as const
              ).map(([name, label]) => (
                <FormGroup
                  key={name}
                  label={t(`discoveryRules.${label}`)}
                  isRequired={name === "repository"}
                  fieldId={`discovery-rule-${name}`}
                >
                  <Controller
                    control={control}
                    name={name}
                    render={({ field }) => (
                      <TextInput
                        id={`discovery-rule-${name}`}
                        value={field.value}
                        onChange={(_, value) => field.onChange(value)}
                        validated={errors[name] ? "error" : "default"}
                      />
                    )}
                  />
                </FormGroup>
              ))}
              <FormGroup
                label={t("discoveryRules.associatedCredentials")}
                fieldId="discovery-rule-credentials"
              >
                <Controller
                  control={control}
                  name="associatedCredentials"
                  render={({ field }) => (
                    <FormSelect
                      id="discovery-rule-credentials"
                      value={field.value}
                      onChange={(_, value) => field.onChange(value)}
                    >
                      <FormSelectOption
                        value=""
                        label={t("discoveryRules.noCredentials")}
                      />
                      <FormSelectOption
                        value="example-git"
                        label="Discovery Git credentials"
                      />
                    </FormSelect>
                  )}
                />
              </FormGroup>
            </>
          )}
          <ActionGroup>
            <Button type="submit">{t("discoveryRules.addRule")}</Button>
            <Button variant="link" onClick={close}>
              {t("discoveryRules.cancel")}
            </Button>
          </ActionGroup>
        </Form>
      </ModalBody>
    </Modal>
  );
};

import { type archestraApiTypes, isMetadataOnlyEdit } from "@shared";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogStickyFooter,
} from "@/components/ui/dialog";
import {
  useCatalogPresets,
  useUpdateInternalMcpCatalogItem,
} from "@/lib/mcp/internal-mcp-catalog.query";
import { useMcpServers } from "@/lib/mcp/mcp-server.query";
import { CascadeReinstallConfirmDialog } from "./cascade-reinstall-confirm-dialog";
import { McpCatalogForm } from "./mcp-catalog-form";
import type { McpCatalogFormValues } from "./mcp-catalog-form.types";
import { transformFormToApiData } from "./mcp-catalog-form.utils";

type McpCatalogApiData =
  archestraApiTypes.CreateInternalMcpCatalogItemData["body"];

interface EditCatalogDialogProps {
  item: archestraApiTypes.GetInternalMcpCatalogResponses["200"][number] | null;
  onClose: () => void;
}

export function EditCatalogDialog({ item, onClose }: EditCatalogDialogProps) {
  return (
    <Dialog open={!!item} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl h-[85vh] flex flex-col overflow-hidden">
        {item && <EditCatalogContent item={item} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

interface EditCatalogContentProps {
  item: NonNullable<EditCatalogDialogProps["item"]>;
  onClose: () => void;
  /** When true, save does not close the dialog */
  keepOpenOnSave?: boolean;
  /** Called when form dirty state changes */
  onDirtyChange?: (isDirty: boolean) => void;
  /** Ref to imperatively trigger form submission */
  submitRef?: React.MutableRefObject<(() => Promise<void>) | null>;
}

export function EditCatalogContent({
  item,
  onClose,
  keepOpenOnSave = false,
  onDirtyChange,
  submitRef,
}: EditCatalogContentProps) {
  const [pendingApiData, setPendingApiData] =
    useState<McpCatalogApiData | null>(null);
  const updateMutation = useUpdateInternalMcpCatalogItem();

  const { data: presets = [] } = useCatalogPresets(item.id);
  const { data: servers = [] } = useMcpServers();
  const affectedCatalogIds = new Set([item.id, ...presets.map((p) => p.id)]);
  const affectedServerCount = servers.filter((s) =>
    s.catalogId ? affectedCatalogIds.has(s.catalogId) : false,
  ).length;

  const performSave = async (apiData: McpCatalogApiData) => {
    const { multitenant: _multitenant, ...updateData } = apiData;

    await updateMutation.mutateAsync({
      id: item.id,
      data: updateData,
    });

    if (!keepOpenOnSave) {
      onClose();
    }
  };

  // The backend's cascade gate sees `Model.update`'s raw row while the
  // route fetched `originalCatalogItem` with `expandSecrets: true`. For
  // rows that carry any secret bag pointer, the resulting
  // `presetFieldValues` / `oauthConfig.client_secret` / etc. asymmetry
  // makes the backend predicate fall through to the cascade even for
  // description-only edits. The frontend's `item` is unexpanded list
  // shape and `apiData` is PATCH-shaped, so the frontend predicate can
  // wrongly return true and suppress the modal — leaving the user with
  // no warning while the backend still reinstalls.
  //
  // Force the modal to show when the catalog has any secret pointer.
  // Optimization still applies to clean catalogs (no bag).
  const hasSecretBag = Boolean(
    item.presetSecretId ?? item.clientSecretId ?? item.localConfigSecretId,
  );

  const onSubmit = async (values: McpCatalogFormValues) => {
    // Skip the cascade-reinstall modal only when (a) there are no
    // installs to reinstall, OR (b) the edit is purely metadata AND
    // the catalog has no secret bag (so the backend's predicate will
    // also see only a metadata diff). Everything else falls through
    // to the modal.
    const apiData = transformFormToApiData(values);
    const skipModal =
      affectedServerCount === 0 ||
      (!hasSecretBag && isMetadataOnlyEdit(item, apiData));
    if (!skipModal) {
      setPendingApiData(apiData);
      return;
    }
    await performSave(apiData);
  };

  return (
    <>
      <McpCatalogForm
        mode="edit"
        initialValues={item}
        onSubmit={onSubmit}
        embedded={keepOpenOnSave}
        nameDisabled
        onDirtyChange={onDirtyChange}
        submitRef={submitRef}
        footer={({ isDirty, onReset }) => {
          if (keepOpenOnSave && !isDirty) return null;
          const Footer = keepOpenOnSave ? DialogStickyFooter : DialogFooter;
          return (
            <Footer className={keepOpenOnSave ? "mt-0" : undefined}>
              {keepOpenOnSave ? (
                <Button variant="outline" onClick={onReset} type="button">
                  Discard changes
                </Button>
              ) : (
                <Button variant="outline" onClick={onClose} type="button">
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                disabled={updateMutation.isPending || !isDirty}
              >
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </Footer>
          );
        }}
      />

      <CascadeReinstallConfirmDialog
        open={pendingApiData !== null}
        onOpenChange={(v) => !v && setPendingApiData(null)}
        onConfirm={async () => {
          if (!pendingApiData) return;
          const apiData = pendingApiData;
          setPendingApiData(null);
          await performSave(apiData);
        }}
        isPending={updateMutation.isPending}
        serverCount={affectedServerCount}
        presetCount={presets.length}
      />
    </>
  );
}

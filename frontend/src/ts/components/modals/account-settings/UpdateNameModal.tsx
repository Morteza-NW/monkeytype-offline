import { UserNameSchema } from "@monkeytype/schemas/users";
import { z } from "zod";

import Ape from "../../../ape";
import { isAuthenticated } from "../../../auth/state";
import { updateName, getUserData } from "../../../queries/user";
import { showSimpleModal } from "../../../states/simple-modal";
import { remoteValidation } from "../../../utils/remote-validation";

export function showUpdateNameModal(): void {
  const userData = getUserData();
  if (!isAuthenticated() || !userData) return;

  showSimpleModal({
    title: "Update name",
    buttonText: "update",
    text: userData.needsToChangeName
      ? "You need to change your account name. This might be because you have a duplicate name, no account name or your name is not allowed (contains whitespace or invalid characters). Sorry for the inconvenience."
      : undefined,
    schema: z.object({
      newName: UserNameSchema,
    }),
    inputs: {
      newName: {
        placeholder: "new name",
        type: "text",
        validation: {
          isValid: remoteValidation(
            async (name: string) =>
              Ape.users.getNameAvailability({ params: { name } }),
            { check: (data) => data.available || "Name not available" },
          ),
          debounceDelay: 1000,
        },
      },
    },

    execFn: async ({ newName }) => {
      const { error } = await updateName(newName);
      if (error !== null) {
        return {
          status: "error",
          message: "Failed to update name",
          notificationOptions: { error },
        };
      }

      return {
        status: "success",
        message: "Name updated",
      };
    },
  });
}

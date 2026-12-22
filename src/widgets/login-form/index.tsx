"use client";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { createFieldProps } from "@/src/shared/libs/form-utils";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { Label } from "@/src/shared/ui/label";
import { getApiErrorMessage } from "@/src/shared/api";
import axios from "axios";
import { useRef, useState } from "react";
import { createFormHook, createFormHookContexts } from "@tanstack/react-form";
import Link from "next/link";
import { useRouter } from "next/navigation";

import z from "zod";

const externalLabel = { externalLabel: true } as const;

const { fieldContext, formContext } = createFormHookContexts();

const { useAppForm } = createFormHook({
  fieldComponents: {
    Input,
  },
  formComponents: {
    Button,
  },
  fieldContext,
  formContext,
});

export const LoginForm = () => {
  const [error, setError] = useState("");
  const edit = useRef(0);
  const router = useRouter();
  const { login } = useAuth();

  const form = useAppForm({
    defaultValues: {
      email: "",
      password: "",
    },
    validators: {
      onChange: z.object({
        email: z.email({ error: "Неправильно написана электронная почта" }),
        password: z.string().min(8, { error: "Не менее 8 символов" }),
      }),
    },
    onSubmit: async ({ value }) => {
      const revision = edit.current;
      setError("");
      try {
        await login(value);
        router.push(Endpoint.ALL_COURSES);
      } catch (cause) {
        if (revision !== edit.current) return;
        setError(
          axios.isAxiosError(cause) &&
            cause.response?.status === 401 &&
            cause.config?.url === "/auth/login"
            ? "Проверьте почту и пароль."
            : getApiErrorMessage(cause),
        );
      }
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4 w-full [&_.text-field:not([data-invalid]):not(:focus-within)]:border-dark-gray/80! [&_.text-field:focus-within]:outline-2 [&_.text-field:focus-within]:outline-offset-2 [&_.text-field:focus-within]:outline-primary-hover"
      onInput={() => {
        edit.current++;
        setError("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await form.handleSubmit();
      }}
    >
      <div className="flex flex-col gap-3 w-full">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-dark-gray">
            Почта
          </Label>
          <form.AppField
            {...createFieldProps(
              "email",
              "example@mail.ru",
              "email",
              "",
              "input",
              { ...externalLabel, autoComplete: "username" },
            )}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-dark-gray">
            Пароль
          </Label>
          <form.AppField
            {...createFieldProps(
              "password",
              "Пароль",
              "password",
              "",
              "input",
              {
                ...externalLabel,
                autoComplete: "current-password",
                hint: "Не менее 8 символов",
              },
            )}
          />
          <Link
            href={Endpoint.FORGET_PASSWORD}
            className="inline-flex min-h-11 items-center self-start text-light-gray hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary-hover"
          >
            Забыли пароль?
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-status-error p-3 text-red">
          {error}
        </p>
      )}
      <form.AppForm>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(pending) => (
            <form.Button loading={pending} type="submit">
              Вход
            </form.Button>
          )}
        </form.Subscribe>
      </form.AppForm>
    </form>
  );
};

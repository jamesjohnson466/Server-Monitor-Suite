import * as React from "react"
import {
  ToastProvider as ToastProviderPrimitive,
  ToastViewport as ToastViewportPrimitive,
  Toast as ToastPrimitive,
  ToastTitle as ToastTitlePrimitive,
  ToastDescription as ToastDescriptionPrimitive,
  ToastClose as ToastClosePrimitive,
  ToastAction as ToastActionPrimitive,
} from "@radix-ui/react-toast"
import { useToast } from "./use-toast"

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProviderPrimitive>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <ToastPrimitive key={id} {...props}>
            <div className="grid gap-1">
              {title && <ToastTitlePrimitive>{title}</ToastTitlePrimitive>}
              {description && (
                <ToastDescriptionPrimitive>{description}</ToastDescriptionPrimitive>
              )}
            </div>
            {action}
            <ToastClosePrimitive />
          </ToastPrimitive>
        )
      })}
      <ToastViewportPrimitive />
    </ToastProviderPrimitive>
  )
}

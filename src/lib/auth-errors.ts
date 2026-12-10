export function translateAuthError(error?: unknown): string {
  if (!error) return "Ocorreu um erro inesperado. Tente novamente."

  const errObj =
    typeof error === "object" && error !== null
      ? (error as { message?: unknown; code?: unknown; status?: unknown })
      : null

  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof errObj?.message === "string"
        ? errObj.message
        : typeof error === "string"
          ? error
          : ""
  const rawCode = typeof errObj?.code === "string" ? errObj.code : ""
  const status = typeof errObj?.status === "number" ? errObj.status : undefined

  const msg = rawMessage.toLowerCase()
  const code = rawCode.toLowerCase()

  if (
    msg.includes("invalid email or password") ||
    msg.includes("invalid password") ||
    msg.includes("invalid credentials") ||
    msg.includes("invalid login") ||
    code.includes("invalid_email_or_password") ||
    code.includes("invalid_credentials")
  ) {
    return "E-mail ou senha incorretos. Verifique seus dados e tente novamente."
  }

  if (msg.includes("invalid origin") || msg.includes("trusted origin")) {
    return "Domínio ainda não autorizado na autenticação. Tente novamente em instantes."
  }

  if (
    msg.includes("user already exists") ||
    msg.includes("email already") ||
    code.includes("user_already_exists")
  ) {
    return "Este e-mail já está cadastrado em nossa plataforma. Tente fazer login."
  }

  if (msg.includes("user not found") || code.includes("user_not_found")) {
    return "Não encontramos uma conta com este e-mail. Verifique o endereço digitado ou cadastre-se."
  }

  if (msg.includes("password is too short") || msg.includes("password too short")) {
    return "A senha informada é muito curta. Ela deve ter no mínimo 9 caracteres."
  }

  if (msg.includes("invalid email") || code.includes("invalid_email")) {
    return "Por favor, informe um endereço de e-mail válido."
  }

  if (msg.includes("too many requests") || status === 429) {
    return "Muitas tentativas realizadas. Aguarde alguns instantes antes de tentar novamente."
  }

  if (msg.includes("network") || msg.includes("failed to fetch")) {
    return "Erro de conexão com o servidor. Verifique sua internet e tente novamente."
  }

  return rawMessage || "Não foi possível concluir a operação. Verifique seus dados e tente novamente."
}


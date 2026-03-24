import { describe, test } from 'vitest'

describe('CreateSessionForm', () => {
  test.todo('renders cwd input and Create Session button')
  test.todo('shows "Working directory is required." when submitting empty input')
  test.todo('calls createSession with trimmed cwd on valid submit')
  test.todo('redirects to /session/{id} on successful creation')
  test.todo('shows error message when createSession API fails')
  test.todo('disables button and shows "Creating..." during submission')
})

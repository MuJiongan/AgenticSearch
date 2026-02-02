// Client for communicating with the model-management-service microservice

const MODEL_SERVICE_BASE_URL = import.meta.env.VITE_MODEL_SERVICE_URL || 'http://localhost:8081'

export type OpenRouterModel = {
  id: string
  name: string
  description?: string
  context_length?: number
  pricing?: {
    prompt: string
    completion: string
  }
  supported_parameters?: string[]
}

export type CustomModel = {
  id: string
  name: string
}

export type ModelsResponse = {
  models: OpenRouterModel[]
  total: number
  cached: boolean
}

export type CustomModelsResponse = {
  models: CustomModel[]
}

export type ErrorResponse = {
  error: string
  code?: string
}

class ModelManagementClient {
  private baseUrl: string
  private userId: string

  constructor(baseUrl: string = MODEL_SERVICE_BASE_URL) {
    this.baseUrl = baseUrl
    this.userId = this.getOrCreateUserId()
  }

  private getOrCreateUserId(): string {
    const storageKey = 'model-management-user-id'
    let userId = localStorage.getItem(storageKey)
    if (!userId) {
      userId = 'user-' + Math.random().toString(36).substring(2, 15)
      localStorage.setItem(storageKey, userId)
    }
    return userId
  }

  private getHeaders(apiKey?: string): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Id': this.userId
    }
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`
    }
    return headers
  }

  async fetchModels(apiKey: string): Promise<ModelsResponse> {
    const response = await fetch(`${this.baseUrl}/api/models`, {
      headers: this.getHeaders(apiKey)
    })

    if (!response.ok) {
      const error: ErrorResponse = await response.json()
      throw new Error(error.error || `Failed to fetch models: ${response.status}`)
    }

    return response.json()
  }

  async getCustomModels(): Promise<CustomModel[]> {
    const response = await fetch(`${this.baseUrl}/api/models/custom`, {
      headers: this.getHeaders()
    })

    if (!response.ok) {
      const error: ErrorResponse = await response.json()
      throw new Error(error.error || `Failed to get custom models: ${response.status}`)
    }

    const data: CustomModelsResponse = await response.json()
    return data.models
  }

  async addCustomModel(model: CustomModel): Promise<CustomModel[]> {
    const response = await fetch(`${this.baseUrl}/api/models/custom`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(model)
    })

    if (!response.ok) {
      const error: ErrorResponse = await response.json()
      throw new Error(error.error || `Failed to add custom model: ${response.status}`)
    }

    const data: CustomModelsResponse = await response.json()
    return data.models
  }

  async removeCustomModel(modelId: string): Promise<CustomModel[]> {
    const response = await fetch(`${this.baseUrl}/api/models/custom/${encodeURIComponent(modelId)}`, {
      method: 'DELETE',
      headers: this.getHeaders()
    })

    if (!response.ok) {
      const error: ErrorResponse = await response.json()
      throw new Error(error.error || `Failed to remove custom model: ${response.status}`)
    }

    const data: CustomModelsResponse = await response.json()
    return data.models
  }

  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`)
      return response.ok
    } catch {
      return false
    }
  }
}

// Export a singleton instance
export const modelManagementClient = new ModelManagementClient()

// Also export the class for testing
export { ModelManagementClient }

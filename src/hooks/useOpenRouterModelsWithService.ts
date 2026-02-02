import { useState, useCallback, useEffect } from 'react'
import { modelManagementClient, type OpenRouterModel, type CustomModel } from '../services/modelManagementClient.js'

// Feature flag to enable/disable microservice integration
const USE_MICROSERVICE = import.meta.env.VITE_USE_MODEL_SERVICE === 'true'

export function useOpenRouterModelsWithService(apiKey: string) {
  const [allModels, setAllModels] = useState<OpenRouterModel[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [customModels, setCustomModels] = useState<CustomModel[]>([])
  const [serviceHealthy, setServiceHealthy] = useState<boolean | null>(null)

  // Check service health on mount
  useEffect(() => {
    if (USE_MICROSERVICE) {
      modelManagementClient.checkHealth().then(setServiceHealthy)
    }
  }, [])

  // Load custom models from service on mount
  useEffect(() => {
    if (USE_MICROSERVICE && serviceHealthy) {
      modelManagementClient.getCustomModels()
        .then(setCustomModels)
        .catch(err => console.error('Failed to load custom models:', err))
    }
  }, [serviceHealthy])

  const fetchModels = useCallback(async () => {
    if (!apiKey) {
      setError('OpenRouter API key required')
      return
    }

    setLoading(true)
    setError(null)

    try {
      if (USE_MICROSERVICE && serviceHealthy) {
        // Use microservice
        const response = await modelManagementClient.fetchModels(apiKey)
        setAllModels(response.models)
      } else {
        // Fallback to direct API call
        const response = await fetch('https://openrouter.ai/api/v1/models', {
          headers: {
            'Authorization': `Bearer ${apiKey}`
          }
        })

        if (!response.ok) {
          throw new Error(`Failed to fetch models: ${response.status}`)
        }

        const data = await response.json()
        const toolCapableModels = (data.data || []).filter((model: OpenRouterModel) =>
          model.supported_parameters?.includes('tools')
        )
        setAllModels(toolCapableModels)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [apiKey, serviceHealthy])

  const addCustomModel = useCallback(async (model: CustomModel) => {
    // Don't add duplicates
    if (customModels.some((m: CustomModel) => m.id === model.id)) {
      return
    }

    if (USE_MICROSERVICE && serviceHealthy) {
      try {
        const updatedModels = await modelManagementClient.addCustomModel(model)
        setCustomModels(updatedModels)
      } catch (err) {
        console.error('Failed to add custom model:', err)
        // Fallback to local state
        setCustomModels(prev => [...prev, model])
      }
    } else {
      setCustomModels(prev => [...prev, model])
    }
  }, [customModels, serviceHealthy])

  const removeCustomModel = useCallback(async (modelId: string) => {
    if (USE_MICROSERVICE && serviceHealthy) {
      try {
        const updatedModels = await modelManagementClient.removeCustomModel(modelId)
        setCustomModels(updatedModels)
      } catch (err) {
        console.error('Failed to remove custom model:', err)
        // Fallback to local state
        setCustomModels(prev => prev.filter((m: CustomModel) => m.id !== modelId))
      }
    } else {
      setCustomModels(prev => prev.filter((m: CustomModel) => m.id !== modelId))
    }
  }, [serviceHealthy])

  return {
    allModels,
    customModels,
    loading,
    error,
    fetchModels,
    addCustomModel,
    removeCustomModel,
    serviceHealthy
  }
}

// Re-export types for convenience
export type { OpenRouterModel, CustomModel }

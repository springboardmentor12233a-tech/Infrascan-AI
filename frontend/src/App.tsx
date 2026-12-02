import { useState } from 'react'
import Login from './Login'
import Dashboard from './pages/Dashboard'
import AdminDashboard from './pages/AdminDashboard'
import Assets from './pages/Assets'
import Results from './pages/Results'
import './App.css'

type Asset = {
  id: number
  name: string
  type: string
  location: string
}

type BatchResult = {
  fileName: string
  result: string
  success: boolean
}

const API_URL = 'http://127.0.0.1:8001'

function App() {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [selectedAssetId, setSelectedAssetId] = useState('')
  const [selectedModel, setSelectedModel] = useState('cnn')
  const [assets, setAssets] = useState<Asset[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [previews, setPreviews] = useState<string[]>([])
  const [batchResults, setBatchResults] = useState<BatchResult[]>([])
  const [segmentationMask, setSegmentationMask] = useState('')
  const [yoloAnnotatedImage, setYoloAnnotatedImage] = useState('')
  const [crackPixelPercentage, setCrackPixelPercentage] =
    useState<number | null>(null)

  const [showLogin, setShowLogin] = useState(true)
  const [showDashboard, setShowDashboard] = useState(false)
  const [showAssets, setShowAssets] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [showAdminDashboard, setShowAdminDashboard] = useState(false)
  const [assessmentResult, setAssessmentResult] = useState('')

  function clearSelectedFiles() {
    previews.forEach(url => URL.revokeObjectURL(url))

    setSelectedFiles([])
    setPreviews([])
    setBatchResults([])
    setAssessmentResult('')
    setSegmentationMask('')
    setYoloAnnotatedImage('')
    setCrackPixelPercentage(null)
  }

  function getPredictionEndpoint() {
    switch (selectedModel) {
      case 'vit':
        return '/predict-vit'
      case 'unet':
        return '/predict-unet'
      case 'yolo':
        return '/predict-yolo'
      default:
        return '/predict-m3'
    }
  }

  async function handleUpload(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (selectedFiles.length === 0) {
      setMessage('Please select at least one image.')
      return
    }

    const token = localStorage.getItem('infrascan_token')

    if (!token) {
      setMessage('Please log in again.')
      return
    }

    setLoading(true)
    setMessage('')
    setAssessmentResult('')
    setBatchResults([])
    setSegmentationMask('')
    setYoloAnnotatedImage('')
    setCrackPixelPercentage(null)

    const results: BatchResult[] = []

    try {
      for (let index = 0; index < selectedFiles.length; index++) {
        const file = selectedFiles[index]

        setMessage(
          `Analyzing image ${index + 1} of ${selectedFiles.length}: ${file.name}`
        )

        try {
          const formData = new FormData()
          formData.append('file', file)

          const endpoint = getPredictionEndpoint()

          const assetQuery = selectedAssetId
            ? `?asset_id=${encodeURIComponent(selectedAssetId)}`
            : ''

          const response = await fetch(
            `${API_URL}${endpoint}${assetQuery}`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
              },
              body: formData,
            }
          )

          const responseText = await response.text()

          let data: any = {}

          try {
            data = responseText ? JSON.parse(responseText) : {}
          } catch {
            throw new Error(
              'The server returned an invalid response.'
            )
          }

          if (!response.ok) {
            throw new Error(
              data.detail ||
              `Prediction failed with status ${response.status}.`
            )
          }

          let resultText = ''

          if (selectedModel === 'yolo') {
            if (data.annotated_image_base64) {
              setYoloAnnotatedImage(
                `data:image/jpeg;base64,${data.annotated_image_base64}`
              )
            } else {
              setYoloAnnotatedImage('')
            }

            resultText =
              `${data.prediction ?? 'Prediction unavailable'} | ` +
              `Detections: ${data.total_detections ?? 0} | ` +
              `Confidence: ${data.confidence_percent ?? 0}%`
          } else if (selectedModel === 'unet') {
            if (data.mask_base64) {
              setSegmentationMask(
                `data:image/png;base64,${data.mask_base64}`
              )
            }

            setCrackPixelPercentage(
              data.crack_pixel_percentage ?? null
            )

            resultText =
              `${data.prediction} | ` +
              `Crack pixels: ${data.crack_pixels} | ` +
              `Coverage: ${data.crack_pixel_percentage}%`
          } else {
            const confidence =
              data.confidence_percent ??
              data.confidence ??
              0

            resultText =
              `Prediction: ${data.prediction} | ` +
              `Confidence: ${confidence}% | ` +
              `${data.note ?? 'AI assessment completed.'}`
          }

          results.push({
            fileName: file.name,
            result: resultText,
            success: true,
          })
        } catch (error) {
          results.push({
            fileName: file.name,
            result:
              error instanceof Error
                ? error.message
                : 'Prediction failed.',
            success: false,
          })
        }

        setBatchResults([...results])
      }

      const successful = results.filter(
        item => item.success
      ).length

      const summary = results
        .map(item =>
          `${item.fileName}: ${
            item.success
              ? item.result
              : `Failed: ${item.result}`
          }`
        )
        .join('\n')

      setAssessmentResult(summary)

      setMessage(
        `Inspection completed. ${successful} of ${selectedFiles.length} images processed successfully.`
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Inspection failed. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files ?? [])

    const validFiles = files.filter(file =>
      [
        'image/jpeg',
        'image/png',
        'image/webp',
      ].includes(file.type)
    )

    if (validFiles.length !== files.length) {
      setMessage(
        'Only JPG, PNG and WEBP images are allowed.'
      )
    } else {
      setMessage('')
    }

    previews.forEach(url => URL.revokeObjectURL(url))

    setSelectedFiles(validFiles)

    setPreviews(
      validFiles.map(file =>
        URL.createObjectURL(file)
      )
    )

    setBatchResults([])
    setAssessmentResult('')
    setSegmentationMask('')
    setYoloAnnotatedImage('')
    setCrackPixelPercentage(null)

    event.target.value = ''
  }

  function handleRemoveFile(index: number) {
    URL.revokeObjectURL(previews[index])

    setSelectedFiles(previous =>
      previous.filter((_, i) => i !== index)
    )

    setPreviews(previous =>
      previous.filter((_, i) => i !== index)
    )

    setBatchResults([])
    setAssessmentResult('')
    setSegmentationMask('')
    setYoloAnnotatedImage('')
    setCrackPixelPercentage(null)
    setMessage('')
  }

  async function handleLogin() {
    const token = localStorage.getItem('infrascan_token')

    if (!token) {
      setShowLogin(true)
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/admin/users`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      setShowLogin(false)
      setShowAssets(false)
      setShowResults(false)

      if (response.status === 200) {
        setShowAdminDashboard(true)
        setShowDashboard(false)
      } else if (response.status === 403) {
        setShowAdminDashboard(false)
        setShowDashboard(true)
      } else {
        throw new Error(
          'Unable to verify account access.'
        )
      }
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Login verification failed.'
      )

      localStorage.removeItem('infrascan_token')
      setShowLogin(true)
    }
  }

  function handleLogout() {
    clearSelectedFiles()

    localStorage.removeItem('infrascan_token')
    localStorage.removeItem('infrascan_role')
    localStorage.removeItem('infrascan_name')

    setShowLogin(true)
    setShowDashboard(false)
    setShowAssets(false)
    setShowResults(false)
    setShowAdminDashboard(false)
  }

  async function handleNewInspection() {
    setShowLogin(false)
    setShowDashboard(false)
    setShowAssets(false)
    setShowResults(false)
    setShowAdminDashboard(false)

    clearSelectedFiles()
    setMessage('')
    setSelectedAssetId('')
    setAssets([])

    const token = localStorage.getItem('infrascan_token')

    if (!token) {
      setMessage('Please log in again.')
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/assets`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error('Unable to load assets.')
      }

      const data = await response.json()
      setAssets(data)
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load assets.'
      )
    }
  }
    function handleOpenAssets() {
    setShowLogin(false)
    setShowDashboard(false)
    setShowAssets(true)
    setShowResults(false)
    setShowAdminDashboard(false)
  }

  function handleOpenResults() {
    setShowLogin(false)
    setShowDashboard(false)
    setShowAssets(false)
    setShowResults(true)
  }

  function handleBackToDashboard() {
    setShowLogin(false)
    setShowDashboard(true)
    setShowAssets(false)
    setShowResults(false)
    setShowAdminDashboard(false)
  }

  return (
    <div className="app">
      {showLogin ? (
        <Login
          onBack={() => setShowLogin(false)}
          onLogin={handleLogin}
        />
      ) : showAdminDashboard ? (
        <>
          <header className="navbar">
            <h2>InfraScan Admin</h2>
            <span>Administrator Panel</span>
            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          </header>

          <AdminDashboard />
        </>
      ) : showDashboard ? (
        <>
          <header className="navbar">
            <h2>InfraScan</h2>
            <span>AI-Powered Infrastructure Inspection</span>
            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          </header>

          <Dashboard
            onNewInspection={handleNewInspection}
            onOpenAssets={handleOpenAssets}
            onOpenResults={handleOpenResults}
          />
        </>
      ) : showAssets ? (
        <>
          <header className="navbar">
            <h2>InfraScan</h2>
            <span>AI-Powered Infrastructure Inspection</span>
            <button
              type="button"
              onClick={handleBackToDashboard}
            >
              Back to Dashboard
            </button>
            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          </header>

          <Assets />
        </>
      ) : showResults ? (
        <>
          <header className="navbar">
            <h2>InfraScan</h2>
            <span>AI-Powered Infrastructure Inspection</span>
            <button
              type="button"
              onClick={handleBackToDashboard}
            >
              Back to Dashboard
            </button>
            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          </header>

          <Results
            result={assessmentResult}
            onBack={handleBackToDashboard}
          />
        </>
      ) : (
        <>
          <header className="navbar">
            <h2>InfraScan</h2>
            <span>AI-Powered Infrastructure Inspection</span>
            <button
              type="button"
              onClick={handleBackToDashboard}
            >
              Dashboard
            </button>
            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          </header>

          <main className="main-content">
            <p className="eyebrow">
              SMART INFRASTRUCTURE MONITORING
            </p>

            <h1>
              Detect Cracks. Protect Infrastructure.
            </h1>

            <p className="description">
              Upload infrastructure images for AI-powered
              crack and damage assessment.
            </p>

            <section className="upload-card">
              <h2>Start a New Inspection</h2>

              <p>
                Select an asset if available and upload one
                or more JPG, PNG or WEBP images.
              </p>

              <form onSubmit={handleUpload}>
                <label>
                  Select Infrastructure Asset (Optional)
                </label>

                <select
                  value={selectedAssetId}
                  onChange={event =>
                    setSelectedAssetId(event.target.value)
                  }
                >
                  <option value="">
                    Continue without an asset
                  </option>

                  {assets.map(asset => (
                    <option
                      key={asset.id}
                      value={asset.id}
                    >
                      {asset.name} - {asset.type}
                    </option>
                  ))}
                </select>

                <label>Select AI Model</label>

                <select
                  value={selectedModel}
                  onChange={event => {
                    setSelectedModel(event.target.value)
                    setYoloAnnotatedImage('')
                    setSegmentationMask('')
                    setCrackPixelPercentage(null)
                    setBatchResults([])
                    setAssessmentResult('')
                  }}
                >
                  <option value="cnn">Six-Class CNN</option>
                  <option value="vit">
                    Vision Transformer (ViT)
                  </option>
                  <option value="unet">
                    U-Net Segmentation
                  </option>
                  <option value="yolo">
                    YOLO Crack Detection
                  </option>
                </select>

                <label>Upload Inspection Images</label>

                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  multiple
                  onChange={handleFileChange}
                />

                {selectedFiles.length > 0 && (
                  <div className="selected-images">
                    <h3>
                      Selected Photos ({selectedFiles.length})
                    </h3>

                    <div className="image-preview-grid">
                      {selectedFiles.map((file, index) => (
                        <div
                          className="selected-image-card"
                          key={`${file.name}-${index}`}
                        >
                          <img
                            className="image-preview"
                            src={previews[index]}
                            alt={`Inspection ${index + 1}`}
                          />

                          <p>{file.name}</p>

                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveFile(index)
                            }
                            disabled={loading}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    loading ||
                    selectedFiles.length === 0
                  }
                >
                  {loading
                    ? 'Analyzing Images...'
                    : `Analyze ${selectedFiles.length || ''} ${
                        selectedFiles.length === 1
                          ? 'Image'
                          : 'Images'
                      }`}
                </button>
              </form>

              {message && (
                <p className="status-message">
                  {message}
                </p>
              )}

              {batchResults.length > 0 && (
                <div className="batch-results">
                  <h3>Inspection Results</h3>

                  {batchResults.map((item, index) => (
                    <article
                      className="batch-result-card"
                      key={`${item.fileName}-${index}`}
                    >
                      <strong>{item.fileName}</strong>

                      <p>
                        {item.success
                          ? item.result
                          : `Failed: ${item.result}`}
                      </p>
                    </article>
                  ))}
                </div>
              )}

              {selectedModel === 'yolo' && yoloAnnotatedImage && (
                <div className="yolo-result">
                  <h3>YOLO Crack Detection (Bounding Boxes)</h3>

                  <img
                    src={yoloAnnotatedImage}
                    alt="YOLO crack detection with bounding boxes"
                    className="yolo-result-image"
                  />
                </div>
              )}

              {segmentationMask && (
                <div className="segmentation-result">
                  <h3>Latest U-Net Segmentation Mask</h3>

                  <img
                    src={segmentationMask}
                    alt="U-Net crack segmentation mask"
                    className="image-preview"
                  />

                  <p>
                    Crack Pixel Percentage:{' '}
                    <strong>
                      {crackPixelPercentage}%
                    </strong>
                  </p>

                  <p>
                    White pixels represent the regions
                    detected by the segmentation model.
                  </p>

                  <p>
                    <strong>Note:</strong> Experimental
                    segmentation; not validated for
                    real-world safety decisions.
                  </p>
                </div>
              )}

              {assessmentResult && (
                <button
                  type="button"
                  onClick={handleOpenResults}
                >
                  View Assessment Results
                </button>
              )}
            </section>

            <p className="footer-note">
              InfraScan · AI-assisted assessment · Human
              engineering review required
            </p>
          </main>
        </>
      )}
    </div>
  )
}

export default App
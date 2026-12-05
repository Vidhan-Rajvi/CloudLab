import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react"

import "@xyflow/react/dist/style.css"
import InfrastructureNode from "../components/InfrastructureNode"
import ComponentLogo from "../components/ComponentLogo"
import ConfigurationPanel from "../components/ConfigurationPanel"
import ValidationPanel from "../components/ValidationPanel"
import ImportPreviewModal from "../components/ImportPreviewModal"
import TemplateLibraryModal from "../components/TemplateLibraryModal"
import DesignHistoryPanel from "../components/DesignHistoryPanel"
import DraftRecoveryBanner from "../components/DraftRecoveryBanner"
import ShareManagementModal from "../components/ShareManagementModal"
import DeploymentManagerModal from "../components/DeploymentManagerModal"
import SimulationPanel from "../components/SimulationPanel"
import AnalysisPanel from "../components/AnalysisPanel"
import {
  applyTheme,
  getStoredTheme,
  getWorkspacePrefs,
} from "../utils/theme"
import {
  clearLocalDraft,
  isDraftMeaningful,
  loadLocalDraft,
  saveLocalDraft,
} from "../utils/draftStorage"
import {
  createHistoryEntry,
  createInitialHistoryState,
  jumpToHistoryIndex,
  pushHistoryEntry,
  redoHistory,
  undoHistory,
} from "../utils/designHistory"
import {
  createArchitectureDocument,
  downloadArchitectureJSON,
  downloadArchitecturePNG,
  downloadArchitectureSVG,
} from "../utils/architectureExport"
import {
  parseArchitectureJSON,
  validateArchitectureDocument,
} from "../utils/architectureImport"
import {
  COMPONENT_CATALOG,
  COMPONENT_CATEGORIES,
} from "../data/componentCatalog"
import { validateConnection } from "../utils/connectionRules"
import { getDefaultConfig } from "../utils/componentSchemas"
import { validateInfrastructure } from "../utils/validationEngine"
import {
  createDesign,
  deleteDesign,
  fetchDesignById,
  fetchDesigns,
  updateDesign,
} from "../services/api"
import "./InfrastructureDesigner.css"

const buildInitialNodes = () => [
  {
    id: "cloud-1",
    type: "infrastructure",
    position: { x: 80, y: 120 },
    data: {
      label: "AWS Cloud",
      category: "CLOUD",
      description: "Amazon Web Services environment",
      icon: "☁",
      color: "orange",
      componentId: "aws-cloud",
      configured: true,
      config: getDefaultConfig("aws-cloud", "CLOUD"),
    },
  },
  {
    id: "compute-1",
    type: "infrastructure",
    position: { x: 400, y: 120 },
    data: {
      label: "Virtual Machine",
      category: "COMPUTE",
      description: "Virtual compute instance",
      icon: "▣",
      color: "blue",
      componentId: "virtual-machine",
      configured: true,
      config: getDefaultConfig("virtual-machine", "COMPUTE"),
    },
  },
  {
    id: "database-1",
    type: "infrastructure",
    position: { x: 720, y: 120 },
    data: {
      label: "PostgreSQL",
      category: "DATABASE",
      description: "Relational database",
      icon: "▤",
      color: "blue",
      componentId: "postgresql",
      configured: true,
      config: getDefaultConfig("postgresql", "DATABASE"),
    },
  },
]

const nodeTypes = {
  infrastructure: InfrastructureNode,
}

function serializeNodesForSave(nodes) {
  return nodes.map((node) => {
    const cleanData = { ...node.data }
    delete cleanData.validationStatus
    delete cleanData.simState
    delete cleanData.isTrafficActive
    return {
      id: node.id,
      type: node.type || "infrastructure",
      position: {
        x: Math.round(node.position.x * 100) / 100,
        y: Math.round(node.position.y * 100) / 100,
      },
      data: cleanData,
    }
  })
}

function serializeEdgesForSave(edges) {
  return edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle || null,
    targetHandle: edge.targetHandle || null,
    label: edge.label || "",
    type: edge.type || "smoothstep",
    animated: edge.animated ?? true,
  }))
}

function DesignerCanvas() {
  const [theme, setTheme] = useState(() => applyTheme(getStoredTheme()))
  const [prefs] = useState(() => getWorkspacePrefs())
  const [isLibraryOpen, setIsLibraryOpen] = useState(true)

  const [nodes, setNodes, onNodesChange] = useNodesState(buildInitialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [searchQuery, setSearchQuery] = useState("")
  const [activeCategory, setActiveCategory] = useState("All")
  const [feedback, setFeedback] = useState(null)
  const [configuringNodeId, setConfiguringNodeId] = useState(null)

  // Design persistence state
  const [activeDesignId, setActiveDesignId] = useState(null)
  const [designName, setDesignName] = useState("Untitled Architecture")
  const [designDescription, setDesignDescription] = useState("")
  const [savedDesigns, setSavedDesigns] = useState([])
  const [loadingDesigns, setLoadingDesigns] = useState(false)
  const [savingDesign, setSavingDesign] = useState(false)
  const [busyDesignId, setBusyDesignId] = useState(null)
  const [isDesignModalOpen, setIsDesignModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState("save")
  const [modalError, setModalError] = useState("")

  // Validation engine state
  const [validationResult, setValidationResult] = useState(null)
  const [isValidationOpen, setIsValidationOpen] = useState(false)

  // Architecture Export & Import state
  const [importPreviewResult, setImportPreviewResult] = useState(null)
  const [importFileName, setImportFileName] = useState("")
  const [isImporting, setIsImporting] = useState(false)
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false)
  const [exportingFormat, setExportingFormat] = useState("")
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false)

  // Undo/Redo & session history state
  const [historyState, setHistoryState] = useState(() =>
    createInitialHistoryState(
      createHistoryEntry({
        label: "Initial architecture canvas",
        name: "Untitled Architecture",
        description: "",
        nodes: buildInitialNodes(),
        edges: [],
      }),
    ),
  )
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  // IndexedDB auto-save & automatic workspace preservation
  const [autoSaveStatus, setAutoSaveStatus] = useState("idle")
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState(null)
  const [recoverableDraft, setRecoverableDraft] = useState(null)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false)
  const [isSimulationOpen, setIsSimulationOpen] = useState(false)
  const [isAnalysisOpen, setIsAnalysisOpen] = useState(false)
  const [simulationSession, setSimulationSession] = useState(null)
  const hasMountedAutoSaveRef = useRef(false)

  const nextNodeId = useRef(1)
  const fileInputRef = useRef(null)
  const canvasContainerRef = useRef(null)
  const exportDropdownRef = useRef(null)
  const { fitView, screenToFlowPosition, setCenter } = useReactFlow()

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark"
    setTheme(applyTheme(next))
  }

  const defaultEdgeOptions = useMemo(() => {
    const isLight = theme === "light"
    const strokeColor = isLight ? "#0d9488" : "#14b8a6"
    return {
      type: "smoothstep",
      animated: true,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: strokeColor,
      },
      style: {
        stroke: strokeColor,
        strokeWidth: 2.2,
      },
      labelStyle: {
        fill: isLight ? "#0c2233" : "#e0f2fe",
        fontSize: 10,
        fontWeight: 700,
      },
      labelBgStyle: {
        fill: isLight ? "#ffffff" : "#0f233a",
        fillOpacity: 0.95,
      },
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 5,
    }
  }, [theme])

  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message })
  }, [])

  const persistWorkingSnapshotNow = useCallback(
    (nextNodes, nextEdges, nextName, nextDescription, nextDesignId) => {
      saveLocalDraft({
        sourceDesignId: nextDesignId ?? activeDesignId,
        name: nextName ?? designName,
        description: nextDescription ?? designDescription,
        nodes: nextNodes,
        edges: nextEdges,
      })
        .then((record) => {
          setAutoSaveStatus("saved")
          setLastDraftSavedAt(record.savedAt)
        })
        .catch(() => {})
    },
    [activeDesignId, designDescription, designName],
  )

  const recordHistory = useCallback(
    (label, nextNodes, nextEdges, nextName = designName, nextDescription = designDescription) => {
      setHistoryState((prev) =>
        pushHistoryEntry(
          prev,
          createHistoryEntry({
            label,
            name: nextName,
            description: nextDescription,
            nodes: nextNodes,
            edges: nextEdges,
          }),
        ),
      )
    },
    [designDescription, designName],
  )

  const resetHistory = useCallback(
    (label, nextNodes, nextEdges, nextName, nextDescription) => {
      setHistoryState(
        createInitialHistoryState(
          createHistoryEntry({
            label,
            name: nextName,
            description: nextDescription,
            nodes: nextNodes,
            edges: nextEdges,
          }),
        ),
      )
    },
    [],
  )

  const restoreHistorySnapshot = useCallback(
    (entry, actionMessage) => {
      if (!entry) return
      const restoredNodes = (entry.nodes || []).map((node) => ({
        ...node,
        type: node.type || "infrastructure",
        selected: false,
        data: { ...node.data, validationStatus: null },
      }))
      const restoredEdges = (entry.edges || []).map((edge) => ({
        ...edge,
        selected: false,
      }))
      setConfiguringNodeId(null)
      setValidationResult(null)
      setIsValidationOpen(false)
      setNodes(restoredNodes)
      setEdges(restoredEdges)
      setDesignName(entry.name)
      setDesignDescription(entry.description || "")
      showFeedback("success", actionMessage)
    },
    [setEdges, setNodes, showFeedback],
  )

  const handleUndo = useCallback(() => {
    setHistoryState((prev) => {
      if (!prev || prev.past.length === 0) return prev
      const next = undoHistory(prev)
      restoreHistorySnapshot(next.present, `Undid: ${prev.present.label}`)
      return next
    })
  }, [restoreHistorySnapshot])

  const handleRedo = useCallback(() => {
    setHistoryState((prev) => {
      if (!prev || prev.future.length === 0) return prev
      const next = redoHistory(prev)
      restoreHistorySnapshot(next.present, `Redid: ${next.present.label}`)
      return next
    })
  }, [restoreHistorySnapshot])

  const handleJumpToHistory = useCallback(
    (timelineIndex) => {
      setHistoryState((prev) => {
        const next = jumpToHistoryIndex(prev, timelineIndex)
        if (next !== prev && next.present) {
          restoreHistorySnapshot(
            next.present,
            `Restored state: ${next.present.label}`,
          )
        }
        return next
      })
      setIsHistoryOpen(false)
    },
    [restoreHistorySnapshot],
  )

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target
      const isEditable =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      if (isEditable) return

      const mod = event.ctrlKey || event.metaKey
      if (!mod) return

      if (event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault()
        handleUndo()
      } else if (
        event.key.toLowerCase() === "y" ||
        (event.key.toLowerCase() === "z" && event.shiftKey)
      ) {
        event.preventDefault()
        handleRedo()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleRedo, handleUndo])

  const applyValidationHighlights = useCallback(
    (result) => {
      const statusMap = result?.nodeStatusMap || {}
      setNodes((currentNodes) =>
        currentNodes.map((node) => ({
          ...node,
          data: {
            ...node.data,
            validationStatus: result
              ? statusMap[node.id] || "valid"
              : null,
          },
        })),
      )
    },
    [setNodes],
  )

  const runDesignValidation = useCallback(
    (targetNodes = nodes, targetEdges = edges, openDrawer = true) => {
      const result = validateInfrastructure(targetNodes, targetEdges)
      setValidationResult(result)
      applyValidationHighlights(result)

      if (openDrawer) {
        setConfiguringNodeId(null)
        setIsSimulationOpen(false)
        setIsAnalysisOpen(false)
        setIsValidationOpen(true)
      }

      if (result.isValid) {
        showFeedback(
          "success",
          `Validation passed (${result.summary.passedChecks}/${result.summary.totalChecks} checks passed, ${result.summary.warnings} warnings).`,
        )
      } else {
        showFeedback(
          "error",
          `Validation found ${result.summary.errors} error${result.summary.errors === 1 ? "" : "s"} and ${result.summary.warnings} warning${result.summary.warnings === 1 ? "" : "s"}.`,
        )
      }

      return result
    },
    [applyValidationHighlights, edges, nodes, showFeedback],
  )

  const handleFocusValidationNode = useCallback(
    (nodeId) => {
      const targetNode = nodes.find((n) => n.id === nodeId)
      if (!targetNode) {
        showFeedback("error", `Resource "${nodeId}" is no longer on the canvas.`)
        return
      }

      setNodes((currentNodes) =>
        currentNodes.map((node) => ({
          ...node,
          selected: node.id === nodeId,
        })),
      )

      setCenter(
        targetNode.position.x + 110,
        targetNode.position.y + 60,
        { zoom: 1.05, duration: 350 },
      )
    },
    [nodes, setCenter, setNodes, showFeedback],
  )

  const refreshSavedDesigns = useCallback(async () => {
    setLoadingDesigns(true)
    try {
      const list = await fetchDesigns()
      setSavedDesigns(list)
    } catch (err) {
      setModalError(err.message || "Unable to load saved designs.")
    } finally {
      setLoadingDesigns(false)
    }
  }, [])

  useEffect(() => {
    refreshSavedDesigns()
  }, [refreshSavedDesigns])

  const filteredComponents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return COMPONENT_CATALOG.filter((component) => {
      const matchesCategory =
        activeCategory === "All" ||
        component.category === activeCategory

      const matchesSearch =
        !query ||
        component.label.toLowerCase().includes(query) ||
        component.description.toLowerCase().includes(query) ||
        component.category.toLowerCase().includes(query)

      return matchesCategory && matchesSearch
    })
  }, [activeCategory, searchQuery])

  const addNode = useCallback(
    (component, position) => {
      const template =
        typeof component === "string"
          ? COMPONENT_CATALOG.find((item) => item.id === component)
          : component

      if (!template) return

      const id = `${template.id}-${Date.now()}-${nextNodeId.current++}`
      const categoryUpper = template.category.toUpperCase()

      const newNode = {
        id,
        type: "infrastructure",
        position: position || {
          x: 140 + (nodes.length % 4) * 65,
          y: 260 + (nodes.length % 5) * 55,
        },
        data: {
          label: template.label,
          category: categoryUpper,
          description: template.description,
          icon: template.icon,
          color: template.color,
          componentId: template.id,
          configured: false,
          config: getDefaultConfig(template.id, categoryUpper),
        },
      }

      const nextNodes = [...nodes, newNode]
      setNodes(nextNodes)
      recordHistory(`Added ${template.label}`, nextNodes, edges)
      setFeedback(null)
    },
    [edges, nodes, recordHistory, setNodes],
  )

  const onDragStart = useCallback((event, component) => {
    event.dataTransfer.setData(
      "application/cloudlab-component",
      component.id,
    )
    event.dataTransfer.effectAllowed = "move"
  }, [])

  const onDragOver = useCallback((event) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
  }, [])

  const onDrop = useCallback(
    (event) => {
      event.preventDefault()

      const componentId = event.dataTransfer.getData(
        "application/cloudlab-component",
      )

      const component = COMPONENT_CATALOG.find(
        (item) => item.id === componentId,
      )

      if (!component) return

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })

      addNode(component, position)
    },
    [addNode, screenToFlowPosition],
  )

  const onConnect = useCallback(
    (connection) => {
      const sourceNode = nodes.find((n) => n.id === connection.source)
      const targetNode = nodes.find((n) => n.id === connection.target)

      const validation = validateConnection(sourceNode, targetNode)
      if (!validation.valid) {
        showFeedback("error", validation.reason)
        return
      }

      const duplicateExists = edges.some(
        (edge) =>
          edge.source === connection.source &&
          edge.target === connection.target,
      )
      if (duplicateExists) {
        showFeedback("error", "These two resources are already connected.")
        return
      }

      const newEdge = {
        ...connection,
        id: `edge-${connection.source}-${connection.target}-${Date.now()}`,
        label: validation.label,
      }

      const nextEdges = addEdge(newEdge, edges)
      setEdges(nextEdges)
      recordHistory(
        `Connected ${sourceNode.data.label} → ${targetNode.data.label}`,
        nodes,
        nextEdges,
      )
      showFeedback(
        "success",
        `Connected ${sourceNode.data.label} → ${targetNode.data.label} (${validation.label}).`,
      )
    },
    [edges, nodes, recordHistory, setEdges, showFeedback],
  )

  const duplicateSelected = useCallback(() => {
    const selectedNodes = nodes.filter((node) => node.selected)
    if (!selectedNodes.length) return

    const copies = selectedNodes.map((node) => ({
      ...node,
      id: `${node.id}-copy-${Date.now()}-${nextNodeId.current++}`,
      position: {
        x: node.position.x + 45,
        y: node.position.y + 45,
      },
      selected: false,
      data: {
        ...node.data,
        validationStatus: null,
        config: node.data.config ? { ...node.data.config } : undefined,
      },
    }))

    const nextNodes = [
      ...nodes.map((node) => ({
        ...node,
        selected: false,
      })),
      ...copies,
    ]
    setNodes(nextNodes)
    recordHistory(
      `Duplicated ${copies.length} resource${copies.length > 1 ? "s" : ""}`,
      nextNodes,
      edges,
    )
  }, [edges, nodes, recordHistory, setNodes])

  const deleteSelected = useCallback(() => {
    const selectedNodeIds = new Set(
      nodes.filter((node) => node.selected).map((node) => node.id),
    )

    if (selectedNodeIds.has(configuringNodeId)) {
      setConfiguringNodeId(null)
    }

    if (selectedNodeIds.size > 0) {
      const nextNodes = nodes.filter((node) => !selectedNodeIds.has(node.id))
      const nextEdges = edges.filter(
        (edge) =>
          !edge.selected &&
          !selectedNodeIds.has(edge.source) &&
          !selectedNodeIds.has(edge.target),
      )
      setNodes(nextNodes)
      setEdges(nextEdges)
      recordHistory(
        `Deleted ${selectedNodeIds.size} resource${selectedNodeIds.size > 1 ? "s" : ""}`,
        nextNodes,
        nextEdges,
      )
      if (isValidationOpen) {
        runDesignValidation(nextNodes, nextEdges, false)
      }
      return
    }

    const nextEdges = edges.filter((edge) => !edge.selected)
    if (nextEdges.length !== edges.length) {
      setEdges(nextEdges)
      recordHistory("Deleted connection", nodes, nextEdges)
    }
    if (isValidationOpen) {
      runDesignValidation(nodes, nextEdges, false)
    }
  }, [configuringNodeId, edges, isValidationOpen, nodes, recordHistory, runDesignValidation, setEdges, setNodes])

  const handleSaveNodeConfig = useCallback(
    (nodeId, updatedData) => {
      const nextNodes = nodes.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              data: {
                ...node.data,
                ...updatedData,
              },
            }
          : node,
      )
      setNodes(nextNodes)
      setConfiguringNodeId(null)
      recordHistory(`Configured ${updatedData.label}`, nextNodes, edges)

      if (isValidationOpen) {
        runDesignValidation(nextNodes, edges, false)
      } else {
        showFeedback("success", `Updated configuration for ${updatedData.label}.`)
      }
    },
    [edges, isValidationOpen, nodes, recordHistory, runDesignValidation, setNodes, showFeedback],
  )

  const openModal = useCallback(
    (tab) => {
      setModalTab(tab)
      setModalError("")
      setIsDesignModalOpen(true)
      refreshSavedDesigns()
    },
    [refreshSavedDesigns],
  )

  const handleSaveDesignSubmit = async (event, saveAsNew = false) => {
    if (event) event.preventDefault()

    const cleanName = designName.trim()
    if (!cleanName) {
      setModalError("Please enter a name for your infrastructure design.")
      return
    }

    setSavingDesign(true)
    setModalError("")

    const payload = {
      name: cleanName,
      description: designDescription.trim(),
      nodes: serializeNodesForSave(nodes),
      edges: serializeEdgesForSave(edges),
    }

    try {
      const saved =
        activeDesignId && !saveAsNew
          ? await updateDesign(activeDesignId, payload)
          : await createDesign(payload)

      setActiveDesignId(saved.id)
      setDesignName(saved.name)
      setDesignDescription(saved.description || "")
      setIsDesignModalOpen(false)
      await refreshSavedDesigns()
      persistWorkingSnapshotNow(nodes, edges, saved.name, saved.description || "", saved.id)
      showFeedback(
        "success",
        `${activeDesignId && !saveAsNew ? "Updated" : "Saved"} design "${saved.name}" (#${saved.id}) in PostgreSQL.`,
      )
    } catch (err) {
      setModalError(err.message || "Failed to save infrastructure design.")
    } finally {
      setSavingDesign(false)
    }
  }

  const handleQuickSave = () => {
    if (activeDesignId) {
      handleSaveDesignSubmit(null, false)
    } else {
      openModal("save")
    }
  }

  const handleLoadDesign = async (designId) => {
    setBusyDesignId(designId)
    setModalError("")
    try {
      const design = await fetchDesignById(designId)
      const restoredNodes = (design.nodes || []).map((node) => ({
        ...node,
        type: node.type || "infrastructure",
        selected: false,
      }))
      const restoredEdges = (design.edges || []).map((edge) => ({
        ...edge,
        selected: false,
      }))

      setConfiguringNodeId(null)
      setValidationResult(null)
      setIsValidationOpen(false)
      setNodes(restoredNodes)
      setEdges(restoredEdges)
      setActiveDesignId(design.id)
      setDesignName(design.name)
      setDesignDescription(design.description || "")
      persistWorkingSnapshotNow(
        restoredNodes,
        restoredEdges,
        design.name,
        design.description || "",
        design.id,
      )
      resetHistory(
        `Loaded "${design.name}"`,
        restoredNodes,
        restoredEdges,
        design.name,
        design.description || "",
      )
      setIsDesignModalOpen(false)
      showFeedback(
        "success",
        `Loaded design "${design.name}" (${restoredNodes.length} nodes, ${restoredEdges.length} connections).`,
      )
      setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 60)
    } catch (err) {
      setModalError(err.message || "Failed to load infrastructure design.")
    } finally {
      setBusyDesignId(null)
    }
  }

  const handleDeleteSavedDesign = async (design) => {
    setBusyDesignId(design.id)
    setModalError("")
    try {
      await deleteDesign(design.id)
      if (activeDesignId === design.id) {
        setActiveDesignId(null)
      }
      await refreshSavedDesigns()
      showFeedback("success", `Deleted saved design "${design.name}".`)
    } catch (err) {
      setModalError(err.message || "Failed to delete saved design.")
    } finally {
      setBusyDesignId(null)
    }
  }

  // Automatic restoration of active workspace when returning from Dashboard/Overview
  useEffect(() => {
    let cancelled = false
    loadLocalDraft()
      .then((draft) => {
        if (cancelled || !isDraftMeaningful(draft)) return

        if (prefs.autoRestoreCanvas) {
          const restoredNodes = (draft.nodes || []).map((node) => ({
            ...node,
            type: node.type || "infrastructure",
            selected: false,
          }))
          const restoredEdges = (draft.edges || []).map((edge) => ({
            ...edge,
            selected: false,
          }))
          setNodes(restoredNodes)
          setEdges(restoredEdges)
          setActiveDesignId(draft.sourceDesignId || null)
          setDesignName(draft.name || "Untitled Architecture")
          setDesignDescription(draft.description || "")
          resetHistory(
            `Restored workspace "${draft.name || "Untitled Architecture"}"`,
            restoredNodes,
            restoredEdges,
            draft.name || "Untitled Architecture",
            draft.description || "",
          )
          setAutoSaveStatus("saved")
          setLastDraftSavedAt(draft.savedAt || new Date().toISOString())
          setTimeout(() => fitView({ padding: 0.2, duration: 250 }), 60)
        } else {
          setRecoverableDraft(draft)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [fitView, prefs.autoRestoreCanvas, resetHistory, setEdges, setNodes])

  // Debounced IndexedDB auto-save on canvas/metadata changes
  useEffect(() => {
    if (!hasMountedAutoSaveRef.current) {
      hasMountedAutoSaveRef.current = true
      return
    }
    if (recoverableDraft) return

    setAutoSaveStatus("saving")
    const timer = window.setTimeout(() => {
      saveLocalDraft({
        sourceDesignId: activeDesignId,
        name: designName,
        description: designDescription,
        nodes,
        edges,
      })
        .then((record) => {
          setAutoSaveStatus("saved")
          setLastDraftSavedAt(record.savedAt)
        })
        .catch(() => {
          setAutoSaveStatus("error")
        })
    }, 550)

    return () => window.clearTimeout(timer)
  }, [activeDesignId, designDescription, designName, edges, nodes, recoverableDraft])

  const handleRestoreRecoveredDraft = useCallback(() => {
    if (!recoverableDraft) return
    const restoredNodes = (recoverableDraft.nodes || []).map((node) => ({
      ...node,
      type: node.type || "infrastructure",
      selected: false,
    }))
    const restoredEdges = (recoverableDraft.edges || []).map((edge) => ({
      ...edge,
      selected: false,
    }))

    setConfiguringNodeId(null)
    setValidationResult(null)
    setIsValidationOpen(false)
    setNodes(restoredNodes)
    setEdges(restoredEdges)
    setActiveDesignId(recoverableDraft.sourceDesignId || null)
    setDesignName(recoverableDraft.name || "Recovered Architecture")
    setDesignDescription(recoverableDraft.description || "")
    resetHistory(
      `Recovered draft "${recoverableDraft.name}"`,
      restoredNodes,
      restoredEdges,
      recoverableDraft.name || "Recovered Architecture",
      recoverableDraft.description || "",
    )
    setRecoverableDraft(null)
    setAutoSaveStatus("saved")
    setLastDraftSavedAt(recoverableDraft.savedAt || new Date().toISOString())
    showFeedback(
      "success",
      `Recovered local draft "${recoverableDraft.name}" (${restoredNodes.length} resources, ${restoredEdges.length} connections).`,
    )
    setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 60)
  }, [fitView, recoverableDraft, resetHistory, setEdges, setNodes, showFeedback])

  const handleDiscardRecoveredDraft = useCallback(() => {
    setRecoverableDraft(null)
    clearLocalDraft().catch(() => {})
    setAutoSaveStatus("idle")
    showFeedback("success", "Discarded previous local draft.")
  }, [showFeedback])

  useEffect(() => {
    if (!isExportMenuOpen) return
    const handleOutsideClick = (event) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(event.target)
      ) {
        setIsExportMenuOpen(false)
      }
    }
    window.document.addEventListener("mousedown", handleOutsideClick)
    return () =>
      window.document.removeEventListener("mousedown", handleOutsideClick)
  }, [isExportMenuOpen])

  const handleExportJSON = () => {
    setIsExportMenuOpen(false)
    try {
      const doc = createArchitectureDocument({
        name: designName,
        description: designDescription,
        nodes,
        edges,
      })
      downloadArchitectureJSON(doc, designName)
      showFeedback("success", `Exported "${doc.design.name}" as JSON.`)
    } catch (err) {
      showFeedback("error", err.message || "Failed to export JSON.")
    }
  }

  const handleExportImage = async (format) => {
    setIsExportMenuOpen(false)
    setExportingFormat(format)
    try {
      const targetEl =
        canvasContainerRef.current?.querySelector(".react-flow") ||
        canvasContainerRef.current
      if (format === "svg") {
        await downloadArchitectureSVG(targetEl, designName)
        showFeedback("success", `Exported "${designName}" as SVG diagram.`)
      } else {
        await downloadArchitecturePNG(targetEl, designName)
        showFeedback("success", `Exported "${designName}" as PNG image.`)
      }
    } catch (err) {
      showFeedback(
        "error",
        err.message || `Failed to export ${format.toUpperCase()}.`,
      )
    } finally {
      setExportingFormat("")
    }
  }

  const handleTriggerImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
      fileInputRef.current.click()
    }
  }

  const handleImportFileSelected = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const parsedResult = parseArchitectureJSON(text)
      setImportFileName(file.name)
      setImportPreviewResult(parsedResult)
    } catch {
      setImportFileName(file.name)
      setImportPreviewResult({
        valid: false,
        errors: [
          {
            severity: "error",
            code: "file-read-error",
            message: "Unable to read the selected architecture file.",
            itemId: null,
          },
        ],
        warnings: [],
        architecture: null,
      })
    }
  }

  const handleCancelImport = () => {
    if (isImporting) return
    setImportPreviewResult(null)
    setImportFileName("")
  }

  const handleConfirmImport = () => {
    if (!importPreviewResult?.valid || !importPreviewResult.architecture) {
      return
    }

    setIsImporting(true)
    try {
      const { name, description, nodes: importedNodes, edges: importedEdges } =
        importPreviewResult.architecture

      setConfiguringNodeId(null)
      setValidationResult(null)
      setIsValidationOpen(false)
      setNodes(importedNodes)
      setEdges(importedEdges)
      setActiveDesignId(null)
      setDesignName(name)
      setDesignDescription(description)
      resetHistory(
        `Imported "${name}"`,
        importedNodes,
        importedEdges,
        name,
        description,
      )
      setImportPreviewResult(null)
      setImportFileName("")

      showFeedback(
        "success",
        `Imported "${name}" as an unsaved draft (${importedNodes.length} resources, ${importedEdges.length} connections).`,
      )
      setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 60)
    } finally {
      setIsImporting(false)
    }
  }

  const handleLoadTemplate = (template) => {
    const validation = validateArchitectureDocument(template.document)
    if (!validation.valid || !validation.architecture) {
      showFeedback(
        "error",
        validation.errors?.[0]?.message ||
          "Selected template failed structure validation.",
      )
      return
    }

    const { name, description, nodes: tplNodes, edges: tplEdges } =
      validation.architecture

    setConfiguringNodeId(null)
    setValidationResult(null)
    setIsValidationOpen(false)
    setNodes(tplNodes)
    setEdges(tplEdges)
    setActiveDesignId(null)
    setDesignName(name)
    setDesignDescription(description)
    resetHistory(
      `Loaded blueprint "${name}"`,
      tplNodes,
      tplEdges,
      name,
      description,
    )
    setIsTemplateModalOpen(false)

    showFeedback(
      "success",
      `Loaded blueprint "${name}" as an unsaved draft (${tplNodes.length} resources, ${tplEdges.length} connections).`,
    )
    setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 60)
  }

  const handleStartNewDesign = () => {
    setConfiguringNodeId(null)
    setValidationResult(null)
    setIsValidationOpen(false)
    const freshNodes = buildInitialNodes()
    setNodes(freshNodes)
    setEdges([])
    setActiveDesignId(null)
    setDesignName("Untitled Architecture")
    setDesignDescription("")
    clearLocalDraft().catch(() => {})
    setAutoSaveStatus("idle")
    resetHistory(
      "Started new design canvas",
      freshNodes,
      [],
      "Untitled Architecture",
      "",
    )
    setIsDesignModalOpen(false)
    showFeedback("success", "Started a fresh design canvas.")
    setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 60)
  }

  const selectedNodes = nodes.filter((node) => node.selected)
  const selectedEdges = edges.filter((edge) => edge.selected)
  const selectedCount = selectedNodes.length

  const simStateMap = useMemo(() => {
    const map = {}
    for (const item of simulationSession?.evaluation?.resource_states || []) {
      map[item.node_id] = item.state
    }
    return map
  }, [simulationSession])

  const trafficNodeSet = useMemo(
    () => new Set(simulationSession?.evaluation?.traffic_trace?.node_ids || []),
    [simulationSession],
  )

  const trafficEdgeSet = useMemo(
    () => new Set(simulationSession?.evaluation?.traffic_trace?.edge_ids || []),
    [simulationSession],
  )

  const simEdgeStatusMap = useMemo(() => {
    const map = {}
    for (const item of simulationSession?.evaluation?.edge_results || []) {
      map[item.edge_id] = item.status
    }
    return map
  }, [simulationSession])

  const simulatedNodes = useMemo(
    () =>
      nodes.map((node) => {
        const simState = simStateMap[node.id] || null
        const isTrafficActive = trafficNodeSet.has(node.id)
        if (!simState && !isTrafficActive) return node
        return {
          ...node,
          data: {
            ...node.data,
            simState,
            isTrafficActive,
          },
        }
      }),
    [nodes, simStateMap, trafficNodeSet],
  )

  const simulatedEdges = useMemo(
    () =>
      edges.map((edge) => {
        const edgeStatus = simEdgeStatusMap[edge.id]
        const onTrafficPath = trafficEdgeSet.has(edge.id)
        if (!edgeStatus && !onTrafficPath) return edge

        let stroke = theme === "light" ? "#0d9488" : "#14b8a6"
        let strokeDasharray
        if (onTrafficPath) {
          stroke = "#10b981"
        } else if (edgeStatus === "FAILED" || edgeStatus === "DISCONNECTED") {
          stroke = "#ef4444"
          strokeDasharray = "6 4"
        }

        return {
          ...edge,
          animated: onTrafficPath || edgeStatus === "CONNECTED",
          style: {
            ...(edge.style || {}),
            stroke,
            strokeWidth: onTrafficPath ? 3.2 : 2.2,
            strokeDasharray,
          },
        }
      }),
    [edges, simEdgeStatusMap, theme, trafficEdgeSet],
  )
  const selectedEdgeCount = selectedEdges.length
  const hasSelection = selectedCount > 0 || selectedEdgeCount > 0

  const configuringNode = useMemo(
    () => nodes.find((node) => node.id === configuringNodeId) || null,
    [configuringNodeId, nodes],
  )

  const openConfigureForSelected = useCallback(() => {
    if (selectedNodes.length === 1) {
      setIsValidationOpen(false)
      setIsSimulationOpen(false)
      setIsAnalysisOpen(false)
      setConfiguringNodeId(selectedNodes[0].id)
    }
  }, [selectedNodes])

  const issueBadgeCount = validationResult
    ? validationResult.summary.errors + validationResult.summary.warnings
    : null

  return (
    <div className="designer-page">
      <header className="designer-topbar">
        <div className="designer-brand">
          <a
            href="/"
            className="designer-back"
            aria-label="Back to dashboard"
            onClick={() =>
              persistWorkingSnapshotNow(
                nodes,
                edges,
                designName,
                designDescription,
                activeDesignId,
              )
            }
          >
            ←
          </a>

          <img
            src="/cloudlab-logo.png"
            alt="CloudLab Logo"
            className="designer-brand-logo"
          />

          <div>
            <strong>CloudLab</strong>
            <span>Infrastructure Designer</span>
          </div>

          <button
            type="button"
            className={`lean-pill-btn ${isLibraryOpen ? "active" : ""}`}
            onClick={() => setIsLibraryOpen((open) => !open)}
            title="Show or collapse the Component Library drawer"
          >
            {isLibraryOpen ? "◀ Library" : "▶ Library"}
          </button>
        </div>

        <div className="designer-topbar-center">
          <span className="designer-live-dot" />
          <strong>{designName}</strong>
          {activeDesignId ? (
            <span className="design-id-pill">Saved #{activeDesignId}</span>
          ) : (
            <span className="design-id-pill unsaved">Unsaved draft</span>
          )}

          {autoSaveStatus === "saving" && (
            <span className="autosave-pill saving">Syncing...</span>
          )}
          {autoSaveStatus === "saved" && lastDraftSavedAt && (
            <span className="autosave-pill saved">
              Auto-saved · {new Date(lastDraftSavedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div className="designer-topbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only-file-input"
            onChange={handleImportFileSelected}
            aria-label="Import architecture JSON file"
          />

          <button
            type="button"
            className="canvas-action secondary"
            onClick={toggleTheme}
            title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>

          <button
            type="button"
            className={`canvas-action ${isSimulationOpen ? "primary" : "secondary"}`}
            onClick={() => {
              setConfiguringNodeId(null)
              setIsValidationOpen(false)
              setIsAnalysisOpen(false)
              setIsAnalysisOpen(false); setIsShareModalOpen(false); setIsDeployModalOpen(false); setIsSimulationOpen((prev) => !prev)
            }}
          >
            Simulate
          </button>

          <button
            type="button"
            className={`canvas-action ${isAnalysisOpen ? "primary" : "secondary"}`}
            onClick={() => {
              setConfiguringNodeId(null)
              setIsValidationOpen(false)
              setIsSimulationOpen(false)
              setIsSimulationOpen(false); setIsShareModalOpen(false); setIsDeployModalOpen(false); setIsAnalysisOpen((prev) => !prev)
            }}
          >
            Analyze
          </button>

          <button
            type="button"
            className="canvas-action secondary"
            onClick={() => {
              if (!activeDesignId) {
                showFeedback("error", "Save your architecture first before generating a share link.")
                openModal("save")
                return
              }
              setIsSimulationOpen(false); setIsAnalysisOpen(false); setIsDeployModalOpen(false); setIsShareModalOpen(true)
            }}
          >
            Share
          </button>

          <button
            type="button"
            className="canvas-action secondary"
            onClick={() => {
              if (!activeDesignId) {
                showFeedback("error", "Save your architecture first before preparing a deployment plan.")
                openModal("save")
                return
              }
              runDesignValidation(nodes, edges, false)
              setIsSimulationOpen(false); setIsAnalysisOpen(false); setIsShareModalOpen(false); setIsDeployModalOpen(true)
            }}
          >
            Deploy
          </button>

          <button
            type="button"
            className="canvas-action secondary"
            onClick={() => setIsTemplateModalOpen(true)}
            title="Browse prebuilt cloud architecture templates"
          >
            Templates
          </button>

          <button
            type="button"
            className="canvas-action secondary"
            onClick={handleTriggerImport}
            title="Import architecture from JSON file"
          >
            Import
          </button>

          <div className="export-dropdown" ref={exportDropdownRef}>
            <button
              type="button"
              className="canvas-action secondary"
              onClick={() => setIsExportMenuOpen((open) => !open)}
              disabled={Boolean(exportingFormat)}
              aria-expanded={isExportMenuOpen}
              title="Export architecture as JSON, SVG, or PNG"
            >
              {exportingFormat
                ? `Exporting...`
                : "Export ▾"}
            </button>

            {isExportMenuOpen && (
              <div className="export-dropdown-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportJSON}
                >
                  <strong>Export JSON</strong>
                  <span>Complete versioned architecture data</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportImage("svg")}
                >
                  <strong>Export SVG</strong>
                  <span>Scalable vector diagram</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportImage("png")}
                >
                  <strong>Export PNG</strong>
                  <span>High-resolution canvas snapshot</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="canvas-action secondary"
            onClick={handleStartNewDesign}
            title="Start a new design"
          >
            New
          </button>

          <button
            type="button"
            className="canvas-action secondary"
            onClick={() => openModal("load")}
            title="Browse and load saved designs"
          >
            Load ({savedDesigns.length})
          </button>

          <button
            type="button"
            className="canvas-action primary"
            onClick={handleQuickSave}
            disabled={savingDesign}
            title="Save design to PostgreSQL"
          >
            {savingDesign ? "Saving..." : activeDesignId ? "Save" : "Save Design"}
          </button>

          {activeDesignId && (
            <button
              type="button"
              className="canvas-action secondary"
              onClick={() => openModal("save")}
              title="Edit name/description or save a copy"
            >
              Save As
            </button>
          )}

          <a
            href="/"
            className="dashboard-link"
            onClick={() =>
              persistWorkingSnapshotNow(
                nodes,
                edges,
                designName,
                designDescription,
                activeDesignId,
              )
            }
          >
            Overview
          </a>
        </div>
      </header>

      <div className="designer-workspace">
        {isLibraryOpen && (
          <aside className="designer-sidebar">
            <div className="designer-sidebar-heading">
              <span>COMPONENT LIBRARY</span>
              <button
                type="button"
                className="library-collapse-btn"
                onClick={() => setIsLibraryOpen(false)}
                title="Collapse Component Library to expand canvas"
              >
                ✕
              </button>
            </div>

            <div className="designer-tool-section component-library">
              <div className="library-heading">
                <div>
                  <h3>Cloud Resources</h3>
                  <p>Click or drag components onto the canvas.</p>
                </div>

                <span className="library-total">
                  {COMPONENT_CATALOG.length}
                </span>
              </div>

              <label className="library-search">
                <span aria-hidden="true">⌕</span>
                <input
                  type="search"
                  placeholder="Search AWS, PostgreSQL, Redis..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  aria-label="Search infrastructure components"
                />
              </label>

              <div className="library-categories" aria-label="Component categories">
                {COMPONENT_CATEGORIES.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={`category-filter ${
                      activeCategory === category ? "active" : ""
                    }`}
                    onClick={() => setActiveCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>

              <div className="library-results" aria-live="polite">
                <div className="library-results-heading">
                  <span>
                    {activeCategory === "All" ? "ALL RESOURCES" : activeCategory.toUpperCase()}
                  </span>
                  <span>{filteredComponents.length} items</span>
                </div>

                {filteredComponents.length > 0 ? (
                  filteredComponents.map((component) => (
                    <button
                      key={component.id}
                      className="component-tool"
                      type="button"
                      draggable
                      onClick={() => addNode(component)}
                      onDragStart={(event) => onDragStart(event, component)}
                      title={`Add or drag ${component.label} to the canvas`}
                    >
                      <span className={`tool-icon ${component.color}`}>
                        <ComponentLogo
                          componentId={component.id}
                          fallbackIcon={component.icon}
                        />
                      </span>

                      <span>
                        <strong>{component.label}</strong>
                        <small>{component.description}</small>
                      </span>

                      <span className="tool-plus">+</span>
                    </button>
                  ))
                ) : (
                  <div className="library-empty">
                    <span>⌕</span>
                    <strong>No components found</strong>
                    <small>Try another search or category.</small>
                  </div>
                )}
              </div>
            </div>

            <div className="designer-sidebar-section">
              <h3>Canvas summary</h3>

              <div className="canvas-info-row">
                <span>Components</span>
                <strong>{nodes.length}</strong>
              </div>

              <div className="canvas-info-row">
                <span>Connections</span>
                <strong>{edges.length}</strong>
              </div>

              <div className="canvas-info-row">
                <span>Saved Designs</span>
                <strong>{savedDesigns.length}</strong>
              </div>
            </div>
          </aside>
        )}

        <main className="designer-main">
          <div className="canvas-heading">
            <div>
              <div className="canvas-eyebrow">VISUAL WORKSPACE</div>
              <h1>Infrastructure Canvas</h1>
              <p>Connect, configure, validate, simulate, and deploy your cloud architecture.</p>
            </div>

            <div className="canvas-actions">
              <button
                type="button"
                className="canvas-action secondary"
                onClick={handleUndo}
                disabled={historyState.past.length === 0}
                title="Undo last change (Ctrl+Z)"
              >
                ↶ Undo
              </button>

              <button
                type="button"
                className="canvas-action secondary"
                onClick={handleRedo}
                disabled={historyState.future.length === 0}
                title="Redo change (Ctrl+Y)"
              >
                ↷ Redo
              </button>

              <div className="history-dropdown-wrap">
                <button
                  type="button"
                  className="canvas-action secondary"
                  onClick={() => setIsHistoryOpen((open) => !open)}
                  title="Inspect and restore session history"
                >
                  History ({historyState.past.length + 1})
                </button>

                <DesignHistoryPanel
                  isOpen={isHistoryOpen}
                  historyState={historyState}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onJumpTo={handleJumpToHistory}
                  onClose={() => setIsHistoryOpen(false)}
                />
              </div>

              <button
                type="button"
                className="canvas-action validate"
                onClick={() => runDesignValidation(nodes, edges, true)}
                title="Validate architecture nodes, configurations, and connections"
              >
                ✓ Validate Design
                {issueBadgeCount !== null && (
                  <span className="validate-btn-count">{issueBadgeCount}</span>
                )}
              </button>

              <button
                type="button"
                className="canvas-action secondary"
                onClick={openConfigureForSelected}
                disabled={selectedCount !== 1}
                title="Select a single resource to configure"
              >
                Configure
              </button>

              <button
                type="button"
                className="canvas-action secondary"
                onClick={duplicateSelected}
                disabled={selectedCount === 0}
              >
                Duplicate
              </button>

              <button
                type="button"
                className="canvas-action danger"
                onClick={deleteSelected}
                disabled={!hasSelection}
              >
                Delete
              </button>

              <button
                type="button"
                className="canvas-action primary"
                onClick={() => fitView({ padding: 0.2, duration: 300 })}
              >
                Fit view
              </button>
            </div>
          </div>

          {recoverableDraft && (
            <DraftRecoveryBanner
              draft={recoverableDraft}
              onRestore={handleRestoreRecoveredDraft}
              onDiscard={handleDiscardRecoveredDraft}
            />
          )}

          {feedback && (
            <div className={`canvas-feedback ${feedback.type}`} role="status">
              <span>{feedback.message}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </div>
          )}

          <div className="canvas-workspace-body">
            <div
              ref={canvasContainerRef}
              className="canvas-container"
              onDrop={onDrop}
              onDragOver={onDragOver}
            >
              <ReactFlow
                nodes={simulatedNodes}
                edges={simulatedEdges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onNodeDragStop={(_event, movedNode) =>
                  recordHistory(
                    `Moved ${movedNode?.data?.label || "resource"}`,
                    nodes,
                    edges,
                  )
                }
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                defaultEdgeOptions={defaultEdgeOptions}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                minZoom={0.2}
                maxZoom={1.5}
                nodesConnectable
                nodesDraggable
                elementsSelectable
                deleteKeyCode={["Delete", "Backspace"]}
                panOnDrag
                zoomOnScroll
                selectionOnDrag={false}
                proOptions={{ hideAttribution: true }}
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={22}
                  size={1.2}
                  color={theme === "light" ? "#cbd5e1" : "#35405b"}
                />

                <Controls
                  showInteractive={false}
                  position="bottom-left"
                />

                {prefs.showMinimap && (
                  <MiniMap
                    position="bottom-right"
                    pannable
                    zoomable
                    style={{ width: 136, height: 84 }}
                    nodeColor={(node) => {
                      if (node.data?.validationStatus === "error") return "#ef4444"
                      if (node.data?.validationStatus === "warning") return "#f59e0b"

                      const colors = {
                        purple: "#8b7cff",
                        blue: "#3b82f6",
                        green: "#10b981",
                        orange: "#f97316",
                        cyan: "#06b6d4",
                        red: "#ef4444",
                      }

                      return colors[node.data?.color] || "#8b7cff"
                    }}
                    maskColor={
                      theme === "light"
                        ? "rgba(241, 245, 249, 0.72)"
                        : "rgba(8, 13, 25, 0.72)"
                    }
                  />
                )}

                <Panel position="top-left" className="canvas-hint">
                  Drag handles to connect · Select node &amp; click Configure · Validate before Deploy
                </Panel>
              </ReactFlow>
            </div>

            {configuringNode && (
              <ConfigurationPanel
                node={configuringNode}
                onSave={handleSaveNodeConfig}
                onClose={() => setConfiguringNodeId(null)}
              />
            )}

            {isValidationOpen && validationResult && !configuringNode && (
              <ValidationPanel
                result={validationResult}
                onRevalidate={() => runDesignValidation(nodes, edges, true)}
                onFocusNode={handleFocusValidationNode}
                onClose={() => {
                  setIsValidationOpen(false)
                  applyValidationHighlights(null)
                }}
              />
            )}

            <SimulationPanel
              isOpen={isSimulationOpen}
              designId={activeDesignId}
              designName={designName}
              nodes={nodes}
              edges={edges}
              simulationSession={simulationSession}
              onSimulationChange={setSimulationSession}
              onClose={() => setIsSimulationOpen(false)}
            />

            <AnalysisPanel
              isOpen={isAnalysisOpen}
              designId={activeDesignId}
              designName={designName}
              nodes={nodes}
              edges={edges}
              simulationSession={simulationSession}
              onApplyProposedDraft={(draft) => {
                setActiveDesignId(null)
                setDesignName(draft.name || `${designName} (HA Hardened Draft)`)
                setNodes(draft.nodes || [])
                setEdges(draft.edges || [])
                setSimulationSession(null)
                setIsAnalysisOpen(false)
                showFeedback(
                  "success",
                  "Loaded proposed HA upgrade as a separate unsaved draft. Your original saved design remains untouched.",
                )
              }}
              onClose={() => setIsAnalysisOpen(false)}
            />
          </div>

          <div className="canvas-footer">
            <span>
              <span className="designer-live-dot" />
              Canvas ready · {nodes.length} resource{nodes.length === 1 ? "" : "s"} · {edges.length} connection{edges.length === 1 ? "" : "s"}
            </span>
            <span>Connect · Configure · Validate · Simulate · Analyze · Deploy</span>
            <span>CloudLab Visual Studio</span>
          </div>
        </main>
      </div>

      {isDesignModalOpen && (
        <div
          className="design-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Infrastructure Design Manager"
        >
          <div className="design-modal">
            <div className="design-modal-header">
              <div>
                <span className="config-eyebrow">POSTGRESQL PERSISTENCE</span>
                <h3>Infrastructure Design Manager</h3>
              </div>
              <button
                type="button"
                className="config-close-btn"
                onClick={() => setIsDesignModalOpen(false)}
                aria-label="Close design manager"
              >
                ✕
              </button>
            </div>

            <div className="design-modal-tabs">
              <button
                type="button"
                className={`design-tab ${modalTab === "save" ? "active" : ""}`}
                onClick={() => {
                  setModalTab("save")
                  setModalError("")
                }}
              >
                Save Design
              </button>
              <button
                type="button"
                className={`design-tab ${modalTab === "load" ? "active" : ""}`}
                onClick={() => {
                  setModalTab("load")
                  setModalError("")
                  refreshSavedDesigns()
                }}
              >
                Saved Designs ({savedDesigns.length})
              </button>
            </div>

            {modalError && <div className="config-error">{modalError}</div>}

            {modalTab === "save" ? (
              <form
                className="design-modal-body"
                onSubmit={(event) => handleSaveDesignSubmit(event, false)}
              >
                <label className="config-field">
                  <span>Design Name *</span>
                  <input
                    type="text"
                    value={designName}
                    onChange={(event) => setDesignName(event.target.value)}
                    placeholder="e.g., Production AWS 3-Tier Web Stack"
                    maxLength={120}
                  />
                </label>

                <label className="config-field">
                  <span>Description</span>
                  <input
                    type="text"
                    value={designDescription}
                    onChange={(event) => setDesignDescription(event.target.value)}
                    placeholder="Optional notes about this cloud architecture"
                    maxLength={1000}
                  />
                </label>

                <div className="design-save-summary">
                  <span>Nodes: <strong>{nodes.length}</strong></span>
                  <span>Connections: <strong>{edges.length}</strong></span>
                  <span>
                    Target: <strong>{activeDesignId ? `Design #${activeDesignId}` : "New record"}</strong>
                  </span>
                </div>

                <div className="config-actions">
                  <button
                    type="button"
                    className="canvas-action secondary"
                    onClick={() => setIsDesignModalOpen(false)}
                  >
                    Cancel
                  </button>

                  {activeDesignId && (
                    <button
                      type="button"
                      className="canvas-action secondary"
                      disabled={savingDesign}
                      onClick={() => handleSaveDesignSubmit(null, true)}
                    >
                      Save as New Copy
                    </button>
                  )}

                  <button
                    type="submit"
                    className="canvas-action primary"
                    disabled={savingDesign}
                  >
                    {savingDesign
                      ? "Saving..."
                      : activeDesignId
                        ? "Update Design"
                        : "Save Design"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="design-modal-body">
                {loadingDesigns ? (
                  <p className="design-empty-state">Loading saved designs...</p>
                ) : savedDesigns.length === 0 ? (
                  <p className="design-empty-state">
                    No saved infrastructure designs yet. Switch to Save Design to store your first architecture.
                  </p>
                ) : (
                  <div className="saved-design-list">
                    {savedDesigns.map((item) => (
                      <div
                        key={item.id}
                        className={`saved-design-card ${
                          activeDesignId === item.id ? "active" : ""
                        }`}
                      >
                        <div className="saved-design-meta">
                          <div className="saved-design-title">
                            <strong>{item.name}</strong>
                            <span className="design-id-pill">#{item.id}</span>
                          </div>
                          {item.description && <p>{item.description}</p>}
                          <small>
                            {item.node_count} nodes · {item.edge_count} connections · Updated{" "}
                            {new Date(item.updated_at).toLocaleString()}
                          </small>
                        </div>

                        <div className="saved-design-actions">
                          <button
                            type="button"
                            className="canvas-action primary"
                            disabled={busyDesignId === item.id}
                            onClick={() => handleLoadDesign(item.id)}
                          >
                            {busyDesignId === item.id ? "Loading..." : "Load"}
                          </button>

                          <button
                            type="button"
                            className="canvas-action danger"
                            disabled={busyDesignId === item.id}
                            onClick={() => handleDeleteSavedDesign(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ImportPreviewModal
        result={importPreviewResult}
        fileName={importFileName}
        onConfirm={handleConfirmImport}
        onCancel={handleCancelImport}
        importing={isImporting}
      />

      <ShareManagementModal
        isOpen={isShareModalOpen}
        designId={activeDesignId}
        designName={designName}
        onClose={() => setIsShareModalOpen(false)}
      />

      <DeploymentManagerModal
        isOpen={isDeployModalOpen}
        designId={activeDesignId}
        designName={designName}
        validationResult={validationResult}
        onClose={() => setIsDeployModalOpen(false)}
      />

      <TemplateLibraryModal
        isOpen={isTemplateModalOpen}
        onLoadTemplate={handleLoadTemplate}
        onClose={() => setIsTemplateModalOpen(false)}
      />
    </div>
  )
}

function InfrastructureDesigner() {
  return (
    <ReactFlowProvider>
      <DesignerCanvas />
    </ReactFlowProvider>
  )
}

export default InfrastructureDesigner

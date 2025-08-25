import { useState, useEffect, useRef } from 'react'
import './App.css'

function App() {
  const canvasRef = useRef(null)
  const animationRef = useRef(null)
  const particlesRef = useRef([])
  const opticalElementsRef = useRef([])
  const wallCollisionsRef = useRef([])
  const energyHistoryRef = useRef([])
  const timeRef = useRef(0)

  // State for physics settings
  const [activeTab, setActiveTab] = useState('simulation')
  const [gravityOn, setGravityOn] = useState(false)
  const [electrostaticsOn, setElectrostaticsOn] = useState(false)
  const [springOn, setSpringOn] = useState(false)
  const [heatOn, setHeatOn] = useState(false)
  const [magneticOn, setMagneticOn] = useState(false)
  const [waveMode, setWaveMode] = useState(false)
  const [opticsMode, setOpticsMode] = useState(false)
  const [inelasticOn, setInelasticOn] = useState(false)
  const [trailsOn, setTrailsOn] = useState(false)
  const [drivenOn, setDrivenOn] = useState(false)
  const [rotatingFrame, setRotatingFrame] = useState(false)

  // Physics constants
  const [G, setG] = useState(0.1)
  const [k, setK] = useState(0.1)
  const [ks, setKs] = useState(0.1)
  const [heatRate, setHeatRate] = useState(0.1)
  const [restitution, setRestitution] = useState(0.5)
  const [B, setB] = useState(0)
  const [driveFreq, setDriveFreq] = useState(0.1)
  const [omega, setOmega] = useState(0)
  const [focalLength, setFocalLength] = useState(100)

  // System display values
  const [systemData, setSystemData] = useState({
    kineticEnergy: 0,
    potentialEnergy: 0,
    totalEnergy: 0,
    angularMomentum: 0,
    temperature: 0,
    pressure: 0,
    entropy: 0
  })

  class Particle {
    constructor(x, y, isWave = false, isLight = false) {
      this.x = x
      this.y = y
      this.vx = isLight ? 100 : (Math.random() - 0.5) * 5
      this.vy = isLight ? 0 : (Math.random() - 0.5) * 5
      this.radius = isLight ? 1 : Math.random() * 3 + 3
      this.mass = isLight ? 0.001 : this.radius * 2
      this.charge = isLight ? 0 : Math.floor(Math.random() * 3) - 1
      this.color = isLight ? '#fff' : `hsl(${Math.random() * 360}, 50%, 70%)`
      this.prevX = x
      this.prevY = y
      this.energy = 0.5 * this.mass * (this.vx ** 2 + this.vy ** 2)
      this.isWave = isWave
      this.isLight = isLight
      this.equilibriumY = y
      this.refractiveIndex = 1
    }

    update(t, canvas, particles, opticalElements, settings) {
      let ax = 0, ay = 0

      if (settings.gravityOn && !this.isLight) {
        particles.forEach(other => {
          if (other !== this && !other.isLight) {
            const dx = other.x - this.x
            const dy = other.y - this.y
            const distSq = dx * dx + dy * dy
            if (distSq > 25 && distSq < 10000) {
              const dist = Math.sqrt(distSq)
              const force = (settings.G * this.mass * other.mass) / distSq
              ax += force * dx / dist
              ay += force * dy / dist
            }
          }
        })
      }

      if (settings.electrostaticsOn && this.charge !== 0) {
        particles.forEach(other => {
          if (other !== this && other.charge !== 0 && !other.isLight) {
            const dx = other.x - this.x
            const dy = other.y - this.y
            const distSq = dx * dx + dy * dy
            if (distSq > 25 && distSq < 10000) {
              const dist = Math.sqrt(distSq)
              const force = (settings.k * this.charge * other.charge) / distSq
              ax += force * dx / dist
              ay += force * dy / dist
            }
          }
        })
      }

      if (settings.springOn && !this.isWave && !this.isLight) {
        particles.forEach(other => {
          if (other !== this && !other.isLight) {
            const dx = other.x - this.x
            const dy = other.y - this.y
            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist > 0 && dist < 50) {
              const force = settings.ks * (dist - 20)
              ax += force * dx / dist
              ay += force * dy / dist
            }
          }
        })
      }

      if (settings.waveMode && this.isWave) {
        const dy = this.y - this.equilibriumY
        const force = -settings.ks * dy
        ay += force / this.mass
        if (settings.drivenOn && particles.indexOf(this) === 0) {
          this.y = this.equilibriumY + 10 * Math.sin(settings.driveFreq * t)
          this.vy = 0
        }
      }

      if (settings.magneticOn && this.charge !== 0 && !this.isLight) {
        const force = this.charge * (this.vx * settings.B)
        ay += force / this.mass
        ax -= this.charge * (this.vy * settings.B) / this.mass
      }

      if (settings.rotatingFrame && !this.isLight) {
        ax += 2 * settings.omega * this.vy + settings.omega * settings.omega * this.x
        ay -= 2 * settings.omega * this.vx + settings.omega * settings.omega * this.y
      }

      this.vx += ax / this.mass
      this.vy += ay / this.mass
      this.prevX = this.x
      this.prevY = this.y
      this.x += this.vx
      this.y += this.vy
      this.energy = 0.5 * this.mass * (this.vx ** 2 + this.vy ** 2)

      // Wall collisions
      if (this.x - this.radius < 0) {
        this.x = this.radius
        wallCollisionsRef.current.push({ 
          mass: this.mass, 
          deltaP: 2 * this.mass * Math.abs(this.vx), 
          time: performance.now() 
        })
        this.vx *= this.isLight ? -1 : -settings.restitution
      } else if (this.x + this.radius > canvas.width) {
        this.x = canvas.width - this.radius
        wallCollisionsRef.current.push({ 
          mass: this.mass, 
          deltaP: 2 * this.mass * Math.abs(this.vx), 
          time: performance.now() 
        })
        this.vx *= this.isLight ? -1 : -settings.restitution
      }

      if (this.y - this.radius < 0) {
        this.y = this.radius
        wallCollisionsRef.current.push({ 
          mass: this.mass, 
          deltaP: 2 * this.mass * Math.abs(this.vy), 
          time: performance.now() 
        })
        this.vy *= this.isLight ? -1 : -settings.restitution
      } else if (this.y + this.radius > canvas.height) {
        this.y = canvas.height - this.radius
        wallCollisionsRef.current.push({ 
          mass: this.mass, 
          deltaP: 2 * this.mass * Math.abs(this.vy), 
          time: performance.now() 
        })
        this.vy *= this.isLight ? -1 : -settings.restitution
      }

      // Particle collisions
      if (!this.isLight) {
        particles.forEach(other => {
          if (other !== this && !other.isLight) {
            const dx = other.x - this.x
            const dy = other.y - this.y
            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < this.radius + other.radius) {
              const m1 = this.mass, m2 = other.mass
              const v1x = this.vx, v1y = this.vy
              const v2x = other.vx, v2y = other.vy
              
              if (settings.inelasticOn) {
                const vfx = (m1 * v1x + m2 * v2x) / (m1 + m2)
                const vfy = (m1 * v1y + m2 * v2y) / (m1 + m2)
                this.vx = vfx * settings.restitution + v1x * (1 - settings.restitution)
                this.vy = vfy * settings.restitution + v1y * (1 - settings.restitution)
                other.vx = vfx * settings.restitution + v2x * (1 - settings.restitution)
                other.vy = vfy * settings.restitution + v2y * (1 - settings.restitution)
              } else {
                this.vx = ((m1 - m2) * v1x + 2 * m2 * v2x) / (m1 + m2)
                this.vy = ((m1 - m2) * v1y + 2 * m2 * v2y) / (m1 + m2)
                other.vx = ((m2 - m1) * v2x + 2 * m1 * v1x) / (m1 + m2)
                other.vy = ((m2 - m1) * v2y + 2 * m1 * v1y) / (m1 + m2)
              }

              const overlap = (this.radius + other.radius - dist) / 2
              const angle = Math.atan2(dy, dx)
              this.x -= overlap * Math.cos(angle)
              this.y -= overlap * Math.sin(angle)
              other.x += overlap * Math.cos(angle)
              other.y += overlap * Math.sin(angle)
            }
          }
        })
      }
    }

    draw(ctx, trailsOn) {
      if (trailsOn && !this.isWave) {
        ctx.beginPath()
        ctx.moveTo(this.prevX, this.prevY)
        ctx.lineTo(this.x, this.y)
        ctx.strokeStyle = this.color
        ctx.globalAlpha = 0.3
        ctx.stroke()
        ctx.globalAlpha = 1
      }
      
      ctx.beginPath()
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2)
      ctx.fillStyle = this.color
      ctx.fill()
      
      if (this.charge !== 0 && !this.isLight) {
        ctx.fillStyle = this.charge > 0 ? '#f00' : '#00f'
        ctx.fillRect(this.x - 2, this.y - 2, 4, 4)
      }
    }
  }

  class OpticalElement {
    constructor(type, x, y, focalLength) {
      this.type = type
      this.x = x
      this.y = y
      this.focalLength = focalLength
    }

    draw(ctx) {
      ctx.beginPath()
      if (this.type === 'lens') {
        ctx.moveTo(this.x, this.y - 50)
        ctx.lineTo(this.x, this.y + 50)
        ctx.strokeStyle = '#0ff'
        ctx.stroke()
      }
    }
  }

  const addParticle = (x, y) => {
    if (particlesRef.current.length > 100) {
      alert('Maximum particle limit reached. Please clear some particles.')
      return
    }

    const canvas = canvasRef.current
    const centerX = x || canvas.width / 2
    const centerY = y || canvas.height / 2

    if (waveMode) {
      particlesRef.current.length = 0
      for (let i = 0; i < 20; i++) {
        particlesRef.current.push(new Particle(100 + i * 20, canvas.height / 2, true))
      }
    } else if (opticsMode) {
      particlesRef.current.push(new Particle(centerX, centerY, false, true))
    } else {
      particlesRef.current.push(new Particle(centerX, centerY))
    }
  }

  const addLens = () => {
    const canvas = canvasRef.current
    opticalElementsRef.current.push(new OpticalElement('lens', canvas.width / 2, canvas.height / 2, focalLength))
  }

  const clearParticles = () => {
    particlesRef.current.length = 0
    opticalElementsRef.current.length = 0
    wallCollisionsRef.current.length = 0
    energyHistoryRef.current.length = 0
  }

  const loadPreset = (preset) => {
    clearParticles()
    const canvas = canvasRef.current
    
    if (preset === 'orbit') {
      const p1 = new Particle(canvas.width / 2, canvas.height / 2)
      const p2 = new Particle(canvas.width / 2 + 100, canvas.height / 2)
      p1.mass = 100
      p2.vy = 5
      particlesRef.current.push(p1, p2)
      setGravityOn(true)
    } else if (preset === 'gas') {
      for (let i = 0; i < 50; i++) {
        particlesRef.current.push(new Particle(Math.random() * canvas.width, Math.random() * canvas.height))
      }
      setHeatOn(true)
    }
  }

  const calculateKineticEnergy = () => {
    return particlesRef.current.reduce((sum, p) => sum + 0.5 * p.mass * (p.vx ** 2 + p.vy ** 2), 0)
  }

  const calculatePotentialEnergy = () => {
    let potential = 0
    const particles = particlesRef.current
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const p1 = particles[i], p2 = particles[j]
        if (!p1.isLight && !p2.isLight) {
          const dx = p2.x - p1.x
          const dy = p2.y - p1.y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist > 1) {
            if (gravityOn) potential -= (G * p1.mass * p2.mass) / dist
            if (electrostaticsOn && p1.charge !== 0 && p2.charge !== 0) {
              potential += (k * p1.charge * p2.charge) / dist
            }
          }
        }
      }
    }
    return potential
  }

  const calculateTemperature = () => {
    if (particlesRef.current.length === 0) return 0
    return (calculateKineticEnergy() / particlesRef.current.length) * 1000
  }

  const calculatePressure = () => {
    const canvas = canvasRef.current
    const area = 2 * (canvas.width + canvas.height)
    const timeWindow = 60
    const recentCollisions = wallCollisionsRef.current.filter(c => c.time > performance.now() - timeWindow * 16.67)
    const totalImpulse = recentCollisions.reduce((sum, c) => sum + c.deltaP, 0)
    return totalImpulse / (area * timeWindow * 16.67 / 1000)
  }

  const animate = () => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!trailsOn || waveMode || opticsMode) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }

    const settings = {
      gravityOn, electrostaticsOn, springOn, heatOn, magneticOn, waveMode, 
      opticsMode, inelasticOn, trailsOn, drivenOn, rotatingFrame,
      G, k, ks, heatRate, restitution, B, driveFreq, omega, focalLength
    }

    particlesRef.current.forEach(p => {
      p.update(timeRef.current, canvas, particlesRef.current, opticalElementsRef.current, settings)
      p.draw(ctx, trailsOn)
    })

    opticalElementsRef.current.forEach(el => el.draw(ctx))

    const ke = calculateKineticEnergy()
    const pe = calculatePotentialEnergy()
    const te = ke + pe
    const temp = calculateTemperature()
    const press = calculatePressure()

    setSystemData({
      kineticEnergy: ke,
      potentialEnergy: pe,
      totalEnergy: te,
      angularMomentum: 0,
      temperature: temp,
      pressure: press,
      entropy: 0
    })

    timeRef.current += 0.01667
    animationRef.current = requestAnimationFrame(animate)
  }

  const exportData = () => {
    // Create HTML file content
    const htmlContent = '<!DOCTYPE html>' +
    '<html lang="en">' +
    '<head>' +
    '    <meta charset="UTF-8">' +
    '    <title>Physics Simulation Data Export</title>' +
    '    <meta name="description" content="Exported data from physics particle simulation">' +
    '    <link rel="stylesheet" href="styles.css">' +
    '</head>' +
    '<body>' +
    '    <div class="data-container">' +
    '        <header class="header">' +
    '            <h1>Physics Simulation Data Export</h1>' +
    '            <p class="export-time">Generated on: ' + new Date().toLocaleString() + '</p>' +
    '        </header>' +
    '        ' +
    '        <div class="data-section">' +
    '            <h2>System Configuration</h2>' +
    '            <div class="info-grid">' +
    '                <div class="info-item">' +
    '                    <label>Simulation Time:</label>' +
    '                    <span>' + timeRef.current.toFixed(2) + ' seconds</span>' +
    '                </div>' +
    '                <div class="info-item">' +
    '                    <label>Total Particles:</label>' +
    '                    <span>' + particlesRef.current.length + '</span>' +
    '                </div>' +
    '                <div class="info-item">' +
    '                    <label>Active Forces:</label>' +
    '                    <span>' + ([gravityOn && 'Gravity', electrostaticsOn && 'Electrostatics', springOn && 'Springs', magneticOn && 'Magnetic'].filter(Boolean).join(', ') || 'None') + '</span>' +
    '                </div>' +
    '            </div>' +
    '        </div>' +
    '        ' +
    '        <div class="data-section">' +
    '            <h2>Energy Analysis</h2>' +
    '            <div class="info-grid">' +
    '                <div class="info-item">' +
    '                    <label>Kinetic Energy:</label>' +
    '                    <span>' + systemData.kineticEnergy.toFixed(2) + ' Joules</span>' +
    '                </div>' +
    '                <div class="info-item">' +
    '                    <label>Potential Energy:</label>' +
    '                    <span>' + systemData.potentialEnergy.toFixed(2) + ' Joules</span>' +
    '                </div>' +
    '                <div class="info-item">' +
    '                    <label>Total Energy:</label>' +
    '                    <span>' + systemData.totalEnergy.toFixed(2) + ' Joules</span>' +
    '                </div>' +
    '            </div>' +
    '        </div>' +
    '        ' +
    '        <div class="data-section">' +
    '            <h2>Thermodynamic Properties</h2>' +
    '            <div class="info-grid">' +
    '                <div class="info-item">' +
    '                    <label>Temperature:</label>' +
    '                    <span>' + systemData.temperature.toFixed(2) + ' Kelvin</span>' +
    '                </div>' +
    '                <div class="info-item">' +
    '                    <label>Pressure:</label>' +
    '                    <span>' + systemData.pressure.toFixed(2) + ' Pascal</span>' +
    '                </div>' +
    '            </div>' +
    '        </div>' +
    '        ' +
    '        <div class="data-section">' +
    '            <h2>Particle Details</h2>' +
    '            <p class="section-description">Detailed information about each particle in the simulation, including position, velocity, and physical properties.</p>' +
    '            <div id="particleData"></div>' +
    '        </div>' +
    '    </div>' +
    '    <script src="script.js"></script>' +
    '</body>' +
    '</html>'

    // Create CSS file content
    const cssContent = '/* Base styles */\n' +
    'body {' +
    '    font-family: "Segoe UI", Arial, sans-serif;' +
    '    margin: 0;' +
    '    padding: 20px;' +
    '    background-color: #f0f2f5;' +
    '    color: #333;' +
    '    line-height: 1.6;' +
    '}' +
    '' +
    '/* Container styles */\n' +
    '.data-container {' +
    '    max-width: 1000px;' +
    '    margin: 0 auto;' +
    '    background-color: white;' +
    '    padding: 30px;' +
    '    border-radius: 12px;' +
    '    box-shadow: 0 2px 8px rgba(0,0,0,0.1);' +
    '}' +
    '' +
    '/* Header styles */\n' +
    '.header {' +
    '    text-align: center;' +
    '    margin-bottom: 30px;' +
    '    padding-bottom: 20px;' +
    '    border-bottom: 2px solid #eee;' +
    '}' +
    '' +
    '.header h1 {' +
    '    color: #2c3e50;' +
    '    margin: 0 0 10px 0;' +
    '}' +
    '' +
    '.export-time {' +
    '    color: #666;' +
    '    font-style: italic;' +
    '}' +
    '' +
    '/* Section styles */\n' +
    '.data-section {' +
    '    margin-bottom: 30px;' +
    '    padding: 20px;' +
    '    border: 1px solid #e1e4e8;' +
    '    border-radius: 8px;' +
    '    background-color: #fff;' +
    '}' +
    '' +
    '.data-section h2 {' +
    '    color: #2c3e50;' +
    '    margin: 0 0 20px 0;' +
    '    padding-bottom: 10px;' +
    '    border-bottom: 1px solid #eee;' +
    '}' +
    '' +
    '.section-description {' +
    '    color: #666;' +
    '    margin-bottom: 20px;' +
    '    font-style: italic;' +
    '}' +
    '' +
    '/* Grid layout for info items */\n' +
    '.info-grid {' +
    '    display: grid;' +
    '    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));' +
    '    gap: 20px;' +
    '}' +
    '' +
    '.info-item {' +
    '    display: flex;' +
    '    flex-direction: column;' +
    '    padding: 10px;' +
    '    background-color: #f8f9fa;' +
    '    border-radius: 6px;' +
    '}' +
    '' +
    '.info-item label {' +
    '    font-weight: 600;' +
    '    color: #495057;' +
    '    margin-bottom: 5px;' +
    '}' +
    '' +
    '.info-item span {' +
    '    color: #2c3e50;' +
    '}' +
    '' +
    '/* Table styles */\n' +
    'table {' +
    '    width: 100%;' +
    '    border-collapse: separate;' +
    '    border-spacing: 0;' +
    '    margin-top: 20px;' +
    '    background-color: white;' +
    '    border-radius: 8px;' +
    '    overflow: hidden;' +
    '}' +
    '' +
    'th, td {' +
    '    padding: 12px 15px;' +
    '    text-align: left;' +
    '    border-bottom: 1px solid #e1e4e8;' +
    '}' +
    '' +
    'th {' +
    '    background-color: #f8f9fa;' +
    '    font-weight: 600;' +
    '    color: #495057;' +
    '    white-space: nowrap;' +
    '}' +
    '' +
    'tr:hover {' +
    '    background-color: #f8f9fa;' +
    '}' +
    '' +
    'tr:last-child td {' +
    '    border-bottom: none;' +
    '}'

    // Create JavaScript file content
    // Format the particle data with proper indentation and comments
    const formattedParticleData = JSON.stringify(particlesRef.current.map(p => {
      // Ensure all numeric values are properly formatted
      return {
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        vx: Number(p.vx.toFixed(2)),
        vy: Number(p.vy.toFixed(2)),
        mass: Number(p.mass.toFixed(2)),
        charge: Number(p.charge),
        energy: Number(p.energy.toFixed(2))
      };
    }), null, 2);

    const jsContent = '// Simulation Data Export\n' +
    '// Generated on: ' + new Date().toLocaleString() + '\n\n' +
    '// This file contains the particle data from the physics simulation\n' +
    '// Each particle has position (x,y), velocity (vx,vy), mass, charge, and energy\n\n' +
    'const particleData = ' + formattedParticleData + ';\n\n' +
    '// Function to create and populate the data table\n' +
    'function createDataTable() {\n' +
    '  const particleDataElement = document.getElementById("particleData");\n' +
    '  const table = document.createElement("table");\n' +
    '  const thead = document.createElement("thead");\n' +
    '  const tbody = document.createElement("tbody");\n\n' +
    '  // Create table header with descriptions\n' +
    '  thead.innerHTML = "<tr>" +\n' +
    '    "<th title=\"X coordinate of the particle\">X Position (px)</th>" +\n' +
    '    "<th title=\"Y coordinate of the particle\">Y Position (px)</th>" +\n' +
    '    "<th title=\"Horizontal velocity\">X Velocity (px/s)</th>" +\n' +
    '    "<th title=\"Vertical velocity\">Y Velocity (px/s)</th>" +\n' +
    '    "<th title=\"Mass of the particle\">Mass (units)</th>" +\n' +
    '    "<th title=\"Electric charge of the particle\">Charge (units)</th>" +\n' +
    '    "<th title=\"Total energy of the particle\">Energy (J)</th>" +\n' +
    '  "</tr>";\n\n' +
    '  // Create table body with formatted values\n' +
    '  particleData.forEach((particle, index) => {\n' +
    '    const row = document.createElement("tr");\n' +
    '    row.innerHTML = ' +
    '      `<td>${particle.x}</td>` +\n' +
    '      `<td>${particle.y}</td>` +\n' +
    '      `<td>${particle.vx}</td>` +\n' +
    '      `<td>${particle.vy}</td>` +\n' +
    '      `<td>${particle.mass}</td>` +\n' +
    '      `<td>${particle.charge}</td>` +\n' +
    '      `<td>${particle.energy}</td>`;\n' +
    '    tbody.appendChild(row);\n' +
    '  });\n\n' +
    '  table.appendChild(thead);\n' +
    '  table.appendChild(tbody);\n' +
    '  particleDataElement.appendChild(table);\n' +
    '}\n\n' +
    '// Initialize the table when the document is loaded\n' +
    'document.addEventListener("DOMContentLoaded", createDataTable);';

    // Create Blob objects for each file
    const htmlBlob = new Blob([htmlContent], { type: 'text/html' })
    const cssBlob = new Blob([cssContent], { type: 'text/css' })
    const jsBlob = new Blob([jsContent], { type: 'text/javascript' })

    // Create download links and trigger downloads
    const downloadFile = (blob, filename) => {
      try {
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.style.display = 'none'
        a.href = url
        a.download = filename
        document.body.appendChild(a)
        a.click()
        setTimeout(() => {
          window.URL.revokeObjectURL(url)
          document.body.removeChild(a)
        }, 100)
      } catch (error) {
        console.error('Error downloading file:', error)
      }
    }

    try {
      // Download files in sequence with slight delays to prevent browser blocking
      downloadFile(jsBlob, 'script.js')
      setTimeout(() => downloadFile(cssBlob, 'styles.css'), 200)
      setTimeout(() => downloadFile(htmlBlob, 'simulation-data.html'), 400)
    } catch (error) {
      console.error('Error in export process:', error)
    }
  }

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    addParticle(x, y)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    canvas.width = 800
    canvas.height = 600
    animate()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [])

  return (
    <div className="app">
      <canvas 
        ref={canvasRef} 
        onClick={handleCanvasClick}
        className="canvas"
      />
      
      <div className="controls">
        <div className="tab-buttons">
          <button 
            onClick={() => setActiveTab('simulation')} 
            className={activeTab === 'simulation' ? 'active' : ''}
          >
            Simulation
          </button>
          <button 
            onClick={() => setActiveTab('mechanics')} 
            className={activeTab === 'mechanics' ? 'active' : ''}
          >
            Mechanics
          </button>
          <button 
            onClick={() => setActiveTab('thermodynamics')} 
            className={activeTab === 'thermodynamics' ? 'active' : ''}
          >
            Thermodynamics
          </button>
          <button 
            onClick={() => setActiveTab('electromagnetism')} 
            className={activeTab === 'electromagnetism' ? 'active' : ''}
          >
            Electromagnetism
          </button>
          <button 
            onClick={() => setActiveTab('waves')} 
            className={activeTab === 'waves' ? 'active' : ''}
          >
            Waves
          </button>
          <button 
            onClick={() => setActiveTab('optics')} 
            className={activeTab === 'optics' ? 'active' : ''}
          >
            Optics
          </button>
          <button 
            onClick={() => setActiveTab('data')} 
            className={activeTab === 'data' ? 'active' : ''}
          >
            Data
          </button>
        </div>

        {activeTab === 'simulation' && (
          <div className="tab-content">
            <button onClick={() => addParticle()}>Add Particle</button>
            <button onClick={clearParticles}>Reset</button>
            <button onClick={() => loadPreset('orbit')}>Preset: Orbit</button>
            <button onClick={() => loadPreset('gas')}>Preset: Gas</button>
          </div>
        )}

        {activeTab === 'mechanics' && (
          <div className="tab-content">
            <button onClick={() => setGravityOn(!gravityOn)}>
              {gravityOn ? 'Disable' : 'Enable'} Gravity
            </button>
            <button onClick={() => setSpringOn(!springOn)}>
              {springOn ? 'Disable' : 'Enable'} Springs
            </button>
            <button onClick={() => setInelasticOn(!inelasticOn)}>
              {inelasticOn ? 'Disable' : 'Enable'} Inelastic Collisions
            </button>
            <button onClick={() => setRotatingFrame(!rotatingFrame)}>
              {rotatingFrame ? 'Disable' : 'Enable'} Rotating Frame
            </button>
            
            <div className="slider-container">
              <label>Gravitational Constant (G): {G.toFixed(2)}</label>
              <input 
                type="range" 
                min="0" 
                max="0.5" 
                step="0.01" 
                value={G} 
                onChange={(e) => setG(parseFloat(e.target.value))}
              />
            </div>
            
            <div className="slider-container">
              <label>Spring Constant (k_s): {ks.toFixed(2)}</label>
              <input 
                type="range" 
                min="0" 
                max="0.5" 
                step="0.01" 
                value={ks} 
                onChange={(e) => setKs(parseFloat(e.target.value))}
              />
            </div>
            
            <div className="slider-container">
              <label>Coefficient of Restitution: {restitution.toFixed(1)}</label>
              <input 
                type="range" 
                min="0" 
                max="1" 
                step="0.1" 
                value={restitution} 
                onChange={(e) => setRestitution(parseFloat(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === 'thermodynamics' && (
          <div className="tab-content">
            <button onClick={() => setHeatOn(!heatOn)}>
              {heatOn ? 'Disable' : 'Enable'} Heat Transfer
            </button>
            
            <div className="slider-container">
              <label>Heat Transfer Rate: {heatRate.toFixed(2)}</label>
              <input 
                type="range" 
                min="0" 
                max="0.5" 
                step="0.01" 
                value={heatRate} 
                onChange={(e) => setHeatRate(parseFloat(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === 'electromagnetism' && (
          <div className="tab-content">
            <button onClick={() => setElectrostaticsOn(!electrostaticsOn)}>
              {electrostaticsOn ? 'Disable' : 'Enable'} Electrostatics
            </button>
            <button onClick={() => setMagneticOn(!magneticOn)}>
              {magneticOn ? 'Disable' : 'Enable'} Magnetic Field
            </button>
            
            <div className="slider-container">
              <label>Coulomb Constant (k): {k.toFixed(2)}</label>
              <input 
                type="range" 
                min="0" 
                max="0.5" 
                step="0.01" 
                value={k} 
                onChange={(e) => setK(parseFloat(e.target.value))}
              />
            </div>
            
            <div className="slider-container">
              <label>Magnetic Field Strength (B): {B.toFixed(2)}</label>
              <input 
                type="range" 
                min="-0.1" 
                max="0.1" 
                step="0.01" 
                value={B} 
                onChange={(e) => setB(parseFloat(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === 'waves' && (
          <div className="tab-content">
            <button onClick={() => setWaveMode(!waveMode)}>
              {waveMode ? 'Disable' : 'Enable'} Wave Simulation
            </button>
            <button onClick={() => setDrivenOn(!drivenOn)}>
              {drivenOn ? 'Disable' : 'Enable'} Driven Oscillations
            </button>
            
            <div className="slider-container">
              <label>Driving Frequency (f): {driveFreq.toFixed(2)}</label>
              <input 
                type="range" 
                min="0" 
                max="0.5" 
                step="0.01" 
                value={driveFreq} 
                onChange={(e) => setDriveFreq(parseFloat(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === 'optics' && (
          <div className="tab-content">
            <button onClick={() => setOpticsMode(!opticsMode)}>
              {opticsMode ? 'Disable' : 'Enable'} Optics Simulation
            </button>
            <button onClick={addLens}>Add Lens</button>
            
            <div className="slider-container">
              <label>Focal Length (px): {focalLength.toFixed(0)}</label>
              <input 
                type="range" 
                min="50" 
                max="200" 
                step="10" 
                value={focalLength} 
                onChange={(e) => setFocalLength(parseFloat(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === 'data' && (
          <div className="tab-content">
            <button onClick={() => setTrailsOn(!trailsOn)}>
              {trailsOn ? 'Hide' : 'Show'} Trajectories
            </button>
            <button 
              onClick={() => {
                const btn = document.activeElement;
                const originalText = btn.textContent;
                btn.textContent = 'Exporting...';
                btn.disabled = true;
                try {
                  exportData();
                  setTimeout(() => {
                    btn.textContent = 'Export Complete!';
                    setTimeout(() => {
                      btn.textContent = originalText;
                      btn.disabled = false;
                    }, 2000);
                  }, 1000);
                } catch (error) {
                  console.error('Export failed:', error);
                  btn.textContent = 'Export Failed';
                  setTimeout(() => {
                    btn.textContent = originalText;
                    btn.disabled = false;
                  }, 2000);
                }
              }}
            >
              Export Data
            </button>
          </div>
        )}

        <div className="display">
          Kinetic Energy: {systemData.kineticEnergy.toFixed(2)} J<br/>
          Potential Energy: {systemData.potentialEnergy.toFixed(2)} J<br/>
          Total Energy: {systemData.totalEnergy.toFixed(2)} J<br/>
          Temperature: {systemData.temperature.toFixed(2)} K<br/>
          Pressure: {systemData.pressure.toFixed(2)} Pa
        </div>
      </div>
    </div>
  )
}

export default App
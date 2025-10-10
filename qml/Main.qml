import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import GravitySandbox 1.0

Window {
    id: root
    width: 1280
    height: 720
    visible: true
    title: qsTr("GravitySandbox")
    color: "#0b0c16"

    Component.onCompleted: {
        if (simulation.pixelsPerMeter <= 0) {
            simulation.pixelsPerMeter = 1.0
        }
    }

    focus: true

    ToolBar {
        id: toolbar
        anchors {
            top: parent.top
            left: parent.left
            right: parent.right
        }
        padding: 8
        background: Rectangle {
            radius: 0
            color: "#151828d0"
            border.width: 1
            border.color: "#1f2336"
        }

        contentItem: RowLayout {
            spacing: 10

            ToolButton {
                id: addPlanetButton
                text: worldView.addPlanetMode ? qsTr("Finish Add") : qsTr("Add Planet")
                checkable: true
                checked: worldView.addPlanetMode
                onToggled: {
                    worldView.addPlanetMode = checked
                    if (!checked) {
                        worldView.addPlanetDragging = false
                        worldCanvas.requestPaint()
                        if (addPlanetDialog.visible) {
                            addPlanetDialog.close()
                        }
                    }
                }
            }

            ToolButton {
                id: pauseButton
                text: simulation.paused ? qsTr("Play") : qsTr("Pause")
                onClicked: simulation.paused = !simulation.paused
            }

            ToolButton {
                text: qsTr("Step")
                onClicked: {
                    if (!simulation.paused) {
                        simulation.paused = true
                    }
                    simulation.stepOnce()
                }
            }

            Button {
                text: qsTr("Reset")
                onClicked: {
                    simulation.reset()
                    worldView.pan = Qt.point(0, 0)
                    worldView.zoom = 1.5
                }
            }

            Button {
                text: qsTr("Delete Selected")
                enabled: simulation.selectedIndex >= 0
                onClicked: simulation.removeSelected()
            }

            ToolSeparator {}

            RowLayout {
                spacing: 4
                Label {
                    text: qsTr("Time")
                    color: "#dfe4ff"
                }
                Slider {
                    id: timeScaleSlider
                    from: 0.1
                    to: 10.0
                    stepSize: 0.1
                    value: simulation.timeScale
                    Layout.preferredWidth: 140
                    onValueChanged: simulation.timeScale = value
                }
                Label {
                    text: simulation.timeScale.toFixed(2)
                    color: "#dfe4ff"
                    Layout.alignment: Qt.AlignVCenter
                }
            }

            ToolSeparator {}

            RowLayout {
                spacing: 4
                Label {
                    text: qsTr("G")
                    color: "#dfe4ff"
                }
                TextField {
                    id: gField
                    text: Number(simulation.G).toFixed(3)
                    validator: DoubleValidator { bottom: 0.0 }
                    inputMethodHints: Qt.ImhPreferNumbers
                    Layout.preferredWidth: 80
                    onEditingFinished: simulation.G = parseFloat(text)
                }
            }

            RowLayout {
                spacing: 4
                Label {
                    text: qsTr("ε")
                    color: "#dfe4ff"
                }
                TextField {
                    id: softeningField
                    text: Number(simulation.softeningEps).toExponential(2)
                    validator: DoubleValidator { bottom: 0.0 }
                    inputMethodHints: Qt.ImhPreferNumbers
                    Layout.preferredWidth: 90
                    onEditingFinished: simulation.softeningEps = parseFloat(text)
                }
            }

            RowLayout {
                spacing: 4
                Label {
                    text: qsTr("Substeps")
                    color: "#dfe4ff"
                }
                SpinBox {
                    id: substepsSpin
                    from: 1
                    to: 32
                    value: simulation.substeps
                    onValueChanged: simulation.substeps = value
                }
            }

            ToolSeparator {}

            RowLayout {
                spacing: 6
                Label {
                    text: qsTr("Trails")
                    color: "#dfe4ff"
                }
                Switch {
                    id: trailSwitch
                    checked: simulation.trailsEnabled
                    onToggled: simulation.trailsEnabled = checked
                }
                Button {
                    text: qsTr("Clear Trails")
                    onClicked: simulation.clearTrails()
                }
            }

            ToolSeparator {}

            Button {
                text: qsTr("Save")
                onClicked: simulation.quickSave()
            }

            Button {
                text: qsTr("Load")
                onClicked: simulation.quickLoad()
            }
        }

        Connections {
            target: simulation
            function onGChanged() {
                gField.text = Number(simulation.G).toFixed(3)
            }
            function onSofteningEpsChanged() {
                softeningField.text = Number(simulation.softeningEps).toExponential(2)
            }
            function onSubstepsChanged() {
                substepsSpin.value = simulation.substeps
            }
            function onTimeScaleChanged() {
                timeScaleSlider.value = simulation.timeScale
            }
            function onTrailsEnabledChanged() {
                trailSwitch.checked = simulation.trailsEnabled
            }
        }
    }

    Item {
        id: worldView
        anchors.fill: parent
        anchors.topMargin: toolbar.height

        property real zoom: 1.5
        property real minZoom: 0.05
        property real maxZoom: 25.0
        property point pan: Qt.point(0, 0)
        property point _panStart: Qt.point(0, 0)
        property int hoveredIndex: -1
        property int selectedIndex: -1
        property real scale: Math.max(0.0001, simulation.pixelsPerMeter * zoom)
        readonly property int bodyCount: bodiesModel.count || 0
        property bool addPlanetMode: false
        property bool addPlanetDragging: false
        property point addPlanetStartWorld: Qt.point(0, 0)
        property point addPlanetCurrentWorld: Qt.point(0, 0)

        function qPoint(p) {
            return Qt.point(p.x !== undefined ? p.x : 0, p.y !== undefined ? p.y : 0)
        }

        function worldToScreen(p) {
            var point = qPoint(p)
            var scaleVal = scale
            return Qt.point(worldCanvas.width * 0.5 + pan.x + point.x * scaleVal,
                            worldCanvas.height * 0.5 + pan.y - point.y * scaleVal)
        }

        function screenToWorld(p) {
            var scaleVal = scale
            var dx = (p.x - worldCanvas.width * 0.5 - pan.x) / scaleVal
            var dy = (worldCanvas.height * 0.5 + pan.y - p.y) / scaleVal
            return Qt.point(dx, dy)
        }

        function clampZoom(value) {
            return Math.max(minZoom, Math.min(maxZoom, value))
        }

        function computeGridSpacing(scaleVal) {
            var targetPx = 100
            var worldUnits = targetPx / scaleVal
            var exponent = Math.floor(Math.log(worldUnits) / Math.log(10))
            var base = Math.pow(10, exponent)
            var candidates = [1, 2, 5, 10]
            for (var i = 0; i < candidates.length; ++i) {
                var candidate = base * candidates[i]
                if (worldUnits <= candidate) {
                    return candidate
                }
            }
            return base * 10
        }

        function bodyAtPoint(pointPx, tolerancePx) {
            var tolerance = tolerancePx !== undefined ? tolerancePx : 14
            var bestIndex = -1
            var bestDist = Number.MAX_VALUE

            for (var i = 0; i < bodyCount; ++i) {
                var body = bodiesModel.get(i)
                if (!body || !body.alive)
                    continue

                var position = worldToScreen(body.pos)
                var dx = position.x - pointPx.x
                var dy = position.y - pointPx.y
                var distance = Math.sqrt(dx * dx + dy * dy)
                var radiusPixels = Math.max(4, body.radius * scale)
                if (distance <= Math.max(radiusPixels, tolerance) && distance < bestDist) {
                    bestDist = distance
                    bestIndex = i
                }
            }
            return bestIndex
        }

        function computeDragVelocity(startWorld, endWorld) {
            var delta = Qt.point(endWorld.x - startWorld.x, endWorld.y - startWorld.y)
            var dtSeconds = simulation.dt * simulation.timeScale
            if (dtSeconds <= 1e-6) {
                dtSeconds = simulation.dt > 0 ? simulation.dt : 1.0
            }
            return Qt.point(delta.x / dtSeconds, delta.y / dtSeconds)
        }

        function drawGrid(ctx) {
            var scaleVal = scale
            var spacing = computeGridSpacing(scaleVal)
            var majorSpacing = spacing * 5

            var topLeft = screenToWorld(Qt.point(0, 0))
            var bottomRight = screenToWorld(Qt.point(worldCanvas.width, worldCanvas.height))

            var startX = Math.floor(topLeft.x / spacing) * spacing
            var endX = Math.ceil(bottomRight.x / spacing) * spacing
            var startY = Math.floor(bottomRight.y / spacing) * spacing
            var endY = Math.ceil(topLeft.y / spacing) * spacing

            ctx.save()
            ctx.lineWidth = 1
            ctx.strokeStyle = "#181a29"

            for (var x = startX; x <= endX; x += spacing) {
                var screenX = worldToScreen(Qt.point(x, 0)).x
                var isAxis = Math.abs(x) < 1e-6
                var isMajor = Math.abs(Math.round(x / majorSpacing) * majorSpacing - x) < 1e-6
                ctx.beginPath()
                ctx.strokeStyle = isAxis ? "#3b80ff" : (isMajor ? "#24283e" : "#151727")
                ctx.moveTo(screenX, 0)
                ctx.lineTo(screenX, worldCanvas.height)
                ctx.stroke()
            }

            for (var y = startY; y <= endY; y += spacing) {
                var screenY = worldToScreen(Qt.point(0, y)).y
                var isAxisY = Math.abs(y) < 1e-6
                var isMajorY = Math.abs(Math.round(y / majorSpacing) * majorSpacing - y) < 1e-6
                ctx.beginPath()
                ctx.strokeStyle = isAxisY ? "#3b80ff" : (isMajorY ? "#24283e" : "#151727")
                ctx.moveTo(0, screenY)
                ctx.lineTo(worldCanvas.width, screenY)
                ctx.stroke()
            }

            ctx.restore()
        }

        function drawTrails(ctx) {
            if (!simulation.trailsEnabled) {
                return
            }

            ctx.save()
            ctx.lineCap = "round"
            ctx.lineJoin = "round"
            ctx.globalAlpha = 0.8

            for (var i = 0; i < bodyCount; ++i) {
                var body = bodiesModel.get(i)
                if (!body || !body.alive || !body.trail || body.trail.length < 2)
                    continue

                var trail = body.trail
                ctx.beginPath()
                var startPoint = worldToScreen(trail[0])
                ctx.moveTo(startPoint.x, startPoint.y)
                for (var t = 1; t < trail.length; ++t) {
                    var point = worldToScreen(trail[t])
                    ctx.lineTo(point.x, point.y)
                }
                ctx.strokeStyle = body.color
                ctx.lineWidth = 2
                ctx.stroke()
            }

            ctx.restore()
        }

        function drawBodies(ctx) {
            ctx.save()
            ctx.lineWidth = 2
            ctx.globalAlpha = 1.0

            var highlight = hoveredIndex >= 0 ? hoveredIndex : selectedIndex

            for (var i = 0; i < bodyCount; ++i) {
                var body = bodiesModel.get(i)
                if (!body || !body.alive)
                    continue

                var screenPos = worldToScreen(body.pos)
                var radiusPixels = Math.max(3, body.radius * scale)

                ctx.beginPath()
                ctx.fillStyle = body.color
                ctx.strokeStyle = i === highlight ? "#f0f9ff" : "#0d0f1c"
                ctx.globalAlpha = 0.85
                ctx.arc(screenPos.x, screenPos.y, radiusPixels, 0, Math.PI * 2)
                ctx.fill()
                ctx.globalAlpha = 1.0
                ctx.stroke()
            }

            ctx.restore()
        }

        function drawVelocityArrow(ctx) {
            var index = hoveredIndex >= 0 ? hoveredIndex : selectedIndex
            if (index < 0 || index >= bodyCount)
                return

            var body = bodiesModel.get(index)
            if (!body || !body.alive)
                return

            var vx = body.vel.x
            var vy = body.vel.y
            var speed = Math.sqrt(vx * vx + vy * vy)
            if (speed <= 1e-6)
                return

            var base = worldToScreen(body.pos)
            var direction = Qt.point(vx / speed, vy / speed)
            var arrowPixels = Math.min(160, Math.max(24, speed * scale * 0.25))

            var tip = Qt.point(base.x + direction.x * arrowPixels,
                               base.y - direction.y * arrowPixels)
            var angle = Math.atan2(tip.y - base.y, tip.x - base.x)
            var headLength = 10

            ctx.save()
            ctx.strokeStyle = "#f6ff8b"
            ctx.fillStyle = "#f6ff8b"
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(base.x, base.y)
            ctx.lineTo(tip.x, tip.y)
            ctx.stroke()

            ctx.beginPath()
            ctx.moveTo(tip.x, tip.y)
            ctx.lineTo(tip.x - headLength * Math.cos(angle - Math.PI / 6),
                       tip.y - headLength * Math.sin(angle - Math.PI / 6))
            ctx.lineTo(tip.x - headLength * Math.cos(angle + Math.PI / 6),
                       tip.y - headLength * Math.sin(angle + Math.PI / 6))
            ctx.closePath()
            ctx.fill()
            ctx.restore()
        }

        function drawAddToolPreview(ctx) {
            if (!addPlanetMode || !addPlanetDragging)
                return

            var startScreen = worldToScreen(addPlanetStartWorld)
            var currentScreen = worldToScreen(addPlanetCurrentWorld)
            var previewColor = addPlanetDialog.selectedColor

            ctx.save()
            ctx.strokeStyle = previewColor
            ctx.fillStyle = previewColor
            ctx.lineWidth = 2
            ctx.globalAlpha = 0.8

            ctx.beginPath()
            ctx.arc(startScreen.x, startScreen.y, 6, 0, Math.PI * 2)
            ctx.fill()

            ctx.beginPath()
            ctx.moveTo(startScreen.x, startScreen.y)
            ctx.lineTo(currentScreen.x, currentScreen.y)
            ctx.stroke()

            var arrowAngle = Math.atan2(currentScreen.y - startScreen.y, currentScreen.x - startScreen.x)
            var headLength = 10
            ctx.beginPath()
            ctx.moveTo(currentScreen.x, currentScreen.y)
            ctx.lineTo(currentScreen.x - headLength * Math.cos(arrowAngle - Math.PI / 6),
                       currentScreen.y - headLength * Math.sin(arrowAngle - Math.PI / 6))
            ctx.lineTo(currentScreen.x - headLength * Math.cos(arrowAngle + Math.PI / 6),
                       currentScreen.y - headLength * Math.sin(arrowAngle + Math.PI / 6))
            ctx.closePath()
            ctx.fill()

            ctx.restore()
        }

        Canvas {
            id: worldCanvas
            anchors.fill: parent
            antialiasing: true
            smooth: true
            renderTarget: Canvas.FramebufferObject

            onPaint: {
                var ctx = getContext("2d")
                ctx.reset()
                ctx.clearRect(0, 0, width, height)

                ctx.save()
                ctx.fillStyle = root.color
                ctx.fillRect(0, 0, width, height)
                ctx.restore()

                drawGrid(ctx)
                drawTrails(ctx)
                drawAddToolPreview(ctx)
                drawBodies(ctx)
                drawVelocityArrow(ctx)

                requestAnimationFrame()
            }

            Component.onCompleted: requestAnimationFrame()
        }

        DragHandler {
            id: panHandler
            target: null
            enabled: !worldView.addPlanetMode
            onActiveChanged: {
                if (active) {
                    worldView._panStart = Qt.point(worldView.pan.x, worldView.pan.y)
                }
            }
            onTranslationChanged: {
                worldView.pan = Qt.point(worldView._panStart.x + translation.x,
                                         worldView._panStart.y + translation.y)
                worldCanvas.requestPaint()
            }
        }

        WheelHandler {
            id: wheelHandler
            target: null
            enabled: true
            onWheel: (event) => {
                var factor = Math.pow(1.0015, event.angleDelta.y)
                var newZoom = clampZoom(worldView.zoom * factor)
                if (Math.abs(newZoom - worldView.zoom) < 1e-4)
                    return

                var cursor = event.position
                var before = screenToWorld(cursor)
                worldView.zoom = newZoom
                var afterScreen = worldView.worldToScreen(before)
                worldView.pan = Qt.point(worldView.pan.x + cursor.x - afterScreen.x,
                                         worldView.pan.y + cursor.y - afterScreen.y)
                worldCanvas.requestPaint()
                event.accepted = true
            }
        }

        HoverHandler {
            id: hoverHandler
            target: null
            acceptedDevices: PointerDevice.Mouse | PointerDevice.TouchPad
            enabled: !worldView.addPlanetMode
            onPointChanged: {
                worldView.hoveredIndex = bodyAtPoint(point.position)
                worldCanvas.requestPaint()
            }
            onActiveChanged: {
                if (!active) {
                    worldView.hoveredIndex = -1
                    worldCanvas.requestPaint()
                }
            }
        }

        TapHandler {
            id: tapHandler
            target: null
            acceptedButtons: Qt.LeftButton
            enabled: !worldView.addPlanetMode
            onTapped: {
                var index = bodyAtPoint(point.position)
                worldView.selectedIndex = index
                simulation.selectBody(index)
                worldCanvas.requestPaint()
            }
        }

        MouseArea {
            id: addPlanetArea
            anchors.fill: parent
            enabled: worldView.addPlanetMode
            acceptedButtons: Qt.LeftButton
            onPressed: (mouse) => {
                worldView.addPlanetDragging = true
                worldView.addPlanetStartWorld = worldView.screenToWorld(Qt.point(mouse.x, mouse.y))
                worldView.addPlanetCurrentWorld = worldView.addPlanetStartWorld
                worldCanvas.requestPaint()
            }
            onPositionChanged: (mouse) => {
                if (!worldView.addPlanetDragging)
                    return
                worldView.addPlanetCurrentWorld = worldView.screenToWorld(Qt.point(mouse.x, mouse.y))
                worldCanvas.requestPaint()
            }
            onReleased: (mouse) => {
                if (!worldView.addPlanetDragging)
                    return
                worldView.addPlanetDragging = false
                worldView.addPlanetCurrentWorld = worldView.screenToWorld(Qt.point(mouse.x, mouse.y))
                var velocity = worldView.computeDragVelocity(worldView.addPlanetStartWorld, worldView.addPlanetCurrentWorld)
                addPlanetDialog.openWith(worldView.addPlanetStartWorld, velocity)
                worldCanvas.requestPaint()
            }
            onCanceled: {
                worldView.addPlanetDragging = false
                worldCanvas.requestPaint()
            }
        }

        Keys.onPressed: (event) => {
            if (event.key === Qt.Key_Space) {
                simulation.paused = !simulation.paused
                event.accepted = true
            }
        }

        Connections {
            target: simulation
            function onBodiesChanged() { worldCanvas.requestPaint() }
            function onPixelsPerMeterChanged() { worldCanvas.requestPaint() }
            function onTrailMaxPointsChanged() { worldCanvas.requestPaint() }
            function onTrailsEnabledChanged() { worldCanvas.requestPaint() }
            function onSelectedIndexChanged() {
                worldView.selectedIndex = simulation.selectedIndex
                worldCanvas.requestPaint()
            }
            function onWarningGenerated(message) {
                hud.logWarning(message)
            }
            function onInfoGenerated(message) { hud.logInfo(message) }
            function onEnergyDriftChanged() { hud.updateEnergy() }
        }
        Component.onCompleted: {
            worldView.selectedIndex = simulation.selectedIndex
            worldCanvas.requestPaint()
        }

        onZoomChanged: worldCanvas.requestPaint()
        onPanChanged: worldCanvas.requestPaint()
        onAddPlanetModeChanged: worldCanvas.requestPaint()
    }

    ColorDialog {
        id: colorDialog
        title: qsTr("Select Color")
        onAccepted: addPlanetDialog.selectedColor = color
    }

    Dialog {
        id: addPlanetDialog
        modal: true
        focus: true
        title: qsTr("New Planet")
        standardButtons: Dialog.Ok | Dialog.Cancel
        property point spawnWorld: Qt.point(0, 0)
        property point initialVelocity: Qt.point(0, 0)
        property color selectedColor: "#7fc8ff"

        contentItem: Column {
            spacing: 10
            padding: 12

            Text {
                text: qsTr("Position: (%1, %2)")
                          .arg(addPlanetDialog.spawnWorld.x.toFixed(2))
                          .arg(addPlanetDialog.spawnWorld.y.toFixed(2))
                color: "#f2f4ff"
                font.family: "Menlo"
                font.pixelSize: 14
            }

            Text {
                text: qsTr("Velocity: (%1, %2) | %3 m/s")
                          .arg(addPlanetDialog.initialVelocity.x.toFixed(2))
                          .arg(addPlanetDialog.initialVelocity.y.toFixed(2))
                          .arg(Math.hypot(addPlanetDialog.initialVelocity.x,
                                           addPlanetDialog.initialVelocity.y).toFixed(2))
                color: "#d0d6ff"
                font.family: "Menlo"
                font.pixelSize: 13
            }

            RowLayout {
                spacing: 8
                Label {
                    text: qsTr("Mass")
                    color: "#dfe4ff"
                }
                SpinBox {
                    id: massSpin
                    from: 1
                    to: 100000
                    value: 50
                    editable: true
                }
            }

            RowLayout {
                spacing: 8
                Label {
                    text: qsTr("Radius")
                    color: "#dfe4ff"
                }
                SpinBox {
                    id: radiusSpin
                    from: 1
                    to: 500
                    value: 8
                    editable: true
                }
            }

            RowLayout {
                spacing: 8
                Label {
                    text: qsTr("Color")
                    color: "#dfe4ff"
                }
                Rectangle {
                    width: 32
                    height: 20
                    radius: 3
                    border.width: 1
                    border.color: "#2a2f48"
                    color: addPlanetDialog.selectedColor
                }
                Button {
                    text: qsTr("Pick")
                    onClicked: {
                        colorDialog.selectedColor = addPlanetDialog.selectedColor
                        colorDialog.open()
                    }
                }
            }
        }

        onAccepted: {
            var index = simulation.addBodyParameters(
                        massSpin.value,
                        addPlanetDialog.spawnWorld,
                        addPlanetDialog.initialVelocity,
                        radiusSpin.value,
                        addPlanetDialog.selectedColor)
            simulation.selectBody(index)
            worldView.selectedIndex = index
            worldView.addPlanetDragging = false
            worldCanvas.requestPaint()
            hud.logInfo(qsTr("Added body #%1").arg(index + 1))
        }
        onRejected: {
            worldView.addPlanetDragging = false
            worldCanvas.requestPaint()
        }

        function openWith(position, velocity) {
            spawnWorld = position
            initialVelocity = velocity
            if (!visible)
                open()
        }
    }

    Item {
        id: hud
        anchors {
            top: parent.top
            left: parent.left
            topMargin: toolbar.height + 16
            leftMargin: 16
        }

        property string lastWarning: ""
        property string lastInfo: ""

        function updateEnergy() {
            var drift = simulation.energyDrift
            if (Math.abs(drift) < 1e-9)
                drift = 0
            energyValue.text = qsTr("Energy drift: %1")
                    .arg(drift === 0 ? "0" : drift.toExponential(3))
        }

        function logWarning(message) {
            lastWarning = message
            warningLabel.text = message.length ? qsTr("⚠ %1").arg(message) : ""
        }

        function logInfo(message) {
            lastInfo = message
            infoLabel.text = message
        }

        Column {
            id: hudColumn
            spacing: 6

            Rectangle {
                width: hudInfo.implicitWidth + 24
                height: hudInfo.implicitHeight + 16
                radius: 8
                color: "#161825cc"
                border.width: 1
                border.color: "#1f2336"

                Column {
                    id: hudInfo
                    anchors {
                        fill: parent
                        leftMargin: 12
                        rightMargin: 12
                        topMargin: 8
                        bottomMargin: 8
                    }
                    spacing: 4

                    Text {
                        text: qsTr("Bodies: %1").arg(worldView.bodyCount)
                        color: "#f2f4ff"
                        font.family: "Menlo"
                        font.pixelSize: 14
                    }
                    Text {
                        text: qsTr("Sim FPS: %1").arg(simulation.frameRate.toFixed(1))
                        color: "#f2f4ff"
                        font.family: "Menlo"
                        font.pixelSize: 14
                    }
                    Text {
                        text: qsTr("dt: %1  substeps: %2")
                                .arg(simulation.dt.toFixed(4))
                                .arg(simulation.substeps)
                        color: "#f2f4ff"
                        font.family: "Menlo"
                        font.pixelSize: 14
                    }
                    Text {
                        id: energyValue
                        color: "#f2f4ff"
                        font.family: "Menlo"
                        font.pixelSize: 14
                    }
                    Text {
                        text: simulation.paused ? qsTr("Paused") : qsTr("Running")
                        color: simulation.paused ? "#ffb347" : "#9dfc7a"
                        font.family: "Menlo"
                        font.pixelSize: 14
                    }
                }
            }

            Text {
                id: infoLabel
                text: ""
                color: "#9dfc7a"
                font.family: "Menlo"
                font.pixelSize: 13
                visible: text.length > 0
            }

            Text {
                id: warningLabel
                text: ""
                color: "#ff8f8f"
                font.family: "Menlo"
                font.pixelSize: 13
                visible: text.length > 0
                Behavior on opacity { NumberAnimation { duration: 180 } }
                opacity: visible ? 1 : 0
            }
        }

        Component.onCompleted: updateEnergy()
    }
}

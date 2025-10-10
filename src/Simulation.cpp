#include "Simulation.h"

#include <QMetaType>
#include <QVariantMap>
#include <QtGlobal>
#include <QtMath>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QJsonParseError>
#include <QStandardPaths>

#include <algorithm>
#include <cmath>
#include <limits>
#include <QDebug>

namespace {

constexpr double kMaxTimeStep = 1.0;

template <typename T>
T clampPositive(T value, T fallback)
{
    return value > T(0) ? value : fallback;
}

QVariant trailToVariant(const QVector<QPointF> &trail)
{
    QVariantList points;
    points.reserve(trail.size());
    for (const auto &point : trail) {
        points.append(QVariant::fromValue(point));
    }
    return points;
}

} // namespace

Simulation::Simulation(QObject *parent)
    : QObject(parent)
{
    qRegisterMetaType<Body>("Body");
    qRegisterMetaType<QVector<Body>>("QVector<Body>");

    m_frameTimer.setInterval(16);
    m_frameTimer.setTimerType(Qt::PreciseTimer);
    connect(&m_frameTimer, &QTimer::timeout, this, &Simulation::onFrame);
    m_frameTimer.start();

    m_elapsedTimer.invalidate();
}

double Simulation::G() const
{
    return m_params.G;
}

void Simulation::setG(double value)
{
    if (!qFuzzyCompare(m_params.G, value)) {
        m_params.G = value;
        emit GChanged();
    }
}

double Simulation::dt() const
{
    return m_params.dt;
}

void Simulation::setDt(double value)
{
    value = clampPositive(value, m_params.dt);
    if (!qFuzzyCompare(m_params.dt, value)) {
        m_params.dt = value;
        emit dtChanged();
    }
}

int Simulation::substeps() const
{
    return m_params.substeps;
}

void Simulation::setSubsteps(int value)
{
    value = value > 0 ? value : 1;
    if (m_params.substeps != value) {
        m_params.substeps = value;
        emit substepsChanged();
    }
}

double Simulation::softeningEps() const
{
    return m_params.softeningEps;
}

void Simulation::setSofteningEps(double value)
{
    value = clampPositive(value, m_params.softeningEps);
    if (!qFuzzyCompare(m_params.softeningEps, value)) {
        m_params.softeningEps = value;
        emit softeningEpsChanged();
    }
}

int Simulation::trailMaxPoints() const
{
    return m_params.trailMaxPoints;
}

void Simulation::setTrailMaxPoints(int value)
{
    value = value >= 0 ? value : m_params.trailMaxPoints;
    if (m_params.trailMaxPoints != value) {
        m_params.trailMaxPoints = value;
        auto bodies = m_bodiesModel.bodies();
        bool changed = false;
        for (int i = 0; i < bodies.size(); ++i) {
            auto &body = bodies[i];
            const int before = body.trail.size();
            enforceTrailLimit(body);
            if (before != body.trail.size()) {
                changed = true;
            }
        }
        if (changed) {
            m_bodiesModel.setBodies(bodies);
        }
        emit trailMaxPointsChanged();
        if (changed) {
            emit bodiesChanged();
        }
    }
}

bool Simulation::paused() const
{
    return m_paused;
}

void Simulation::setPaused(bool value)
{
    if (m_paused != value) {
        m_paused = value;
        if (!m_paused) {
            m_elapsedTimer.invalidate();
        }
        emit pausedChanged();
    }
}

double Simulation::timeScale() const
{
    return m_timeScale;
}

void Simulation::setTimeScale(double value)
{
    value = clampPositive(value, m_timeScale);
    if (!qFuzzyCompare(m_timeScale, value)) {
        m_timeScale = value;
        emit timeScaleChanged();
    }
}

double Simulation::pixelsPerMeter() const
{
    return m_pixelsPerMeter;
}

void Simulation::setPixelsPerMeter(double value)
{
    value = clampPositive(value, m_pixelsPerMeter);
    if (!qFuzzyCompare(m_pixelsPerMeter, value)) {
        m_pixelsPerMeter = value;
        emit pixelsPerMeterChanged();
    }
}

BodiesModel *Simulation::bodiesModel()
{
    return &m_bodiesModel;
}

void Simulation::addBody(const Body &body)
{
    Body newBody = body;
    newBody.trail.clear();
    newBody.alive = true;
    if (m_trailsEnabled && m_params.trailMaxPoints > 0) {
        newBody.trail.reserve(m_params.trailMaxPoints);
    }
    m_bodiesModel.appendBody(newBody);
    markEnergyDirty();
    emit bodiesChanged();
}

int Simulation::addBodyParameters(double mass, const QPointF &position, const QPointF &velocity, double radius, const QColor &color)
{
    Body body;
    body.mass = mass;
    body.pos = QVector2D(position);
    body.vel = QVector2D(velocity);
    body.radius = radius;
    body.color = color.isValid() ? color : QColor(Qt::white);
    body.alive = true;
    addBody(body);
    return m_bodiesModel.rowCount() - 1;
}

void Simulation::removeSelected()
{
    if (m_selectedIndex < 0 || m_selectedIndex >= m_bodiesModel.rowCount()) {
        return;
    }
    m_bodiesModel.removeBody(m_selectedIndex);
    m_selectedIndex = -1;
    emit selectedIndexChanged();
    markEnergyDirty();
    emit bodiesChanged();
}

void Simulation::reset()
{
    m_bodiesModel.clear();
    m_accumulator = 0.0;
    m_selectedIndex = -1;
    m_lastFrameRate = 0.0;
    markEnergyDirty();
    emit frameRateChanged();
    emit selectedIndexChanged();
    emit bodiesChanged();
}

void Simulation::stepOnce()
{
    const int steps = qMax(1, m_params.substeps);
    const double subDt = m_params.dt / static_cast<double>(steps);
    for (int i = 0; i < steps; ++i) {
        const bool recordTrail = (i == steps - 1);
        stepIntegration(subDt, recordTrail);
    }
    emit bodiesChanged();
}

void Simulation::tick(double realDt)
{
    if (m_paused) {
        return;
    }

    realDt = qBound(0.0, realDt, kMaxTimeStep);
    if (realDt <= 0.0) {
        return;
    }

    m_accumulator += realDt * m_timeScale;

    const int steps = qMax(1, m_params.substeps);
    const double frameDt = m_params.dt;

    while (m_accumulator >= frameDt) {
        const double subDt = frameDt / static_cast<double>(steps);
        for (int i = 0; i < steps; ++i) {
            const bool recordTrail = (i == steps - 1);
            stepIntegration(subDt, recordTrail);
        }
        m_accumulator -= frameDt;
    }
    emit bodiesChanged();
}

QVariantList Simulation::latestSnapshot() const
{
    QVariantList snapshot;
    const auto &bodies = m_bodiesModel.bodies();
    snapshot.reserve(bodies.size());
    for (const auto &body : bodies) {
        snapshot.append(bodyToVariant(body));
    }
    return snapshot;
}

QVector2D Simulation::conservedMomentum() const
{
    QVector2D momentum;
    const auto &bodies = m_bodiesModel.bodies();
    for (const auto &body : bodies) {
        if (!body.alive || body.mass <= 0.0) {
            continue;
        }
        momentum += body.mass * body.vel;
    }
    return momentum;
}

double Simulation::approxEnergy() const
{
    const auto &bodies = m_bodiesModel.bodies();
    if (bodies.isEmpty()) {
        return 0.0;
    }

    double kinetic = 0.0;
    for (const auto &body : bodies) {
        if (!body.alive || body.mass <= 0.0) {
            continue;
        }
        kinetic += 0.5 * body.mass * body.vel.lengthSquared();
    }

    double potential = 0.0;
    const double softeningSq = m_params.softeningEps * m_params.softeningEps;
    for (int i = 0; i < bodies.size(); ++i) {
        const auto &a = bodies[i];
        if (!a.alive || a.mass <= 0.0) {
            continue;
        }
        for (int j = i + 1; j < bodies.size(); ++j) {
            const auto &b = bodies[j];
            if (!b.alive || b.mass <= 0.0) {
                continue;
            }
            const QVector2D delta = b.pos - a.pos;
            const double distanceSq = QVector2D::dotProduct(delta, delta);
            const double softened = distanceSq + softeningSq;
            if (softened <= 0.0) {
                continue;
            }
            potential -= m_params.G * a.mass * b.mass / std::sqrt(softened);
        }
    }

    return kinetic + potential;
}

void Simulation::selectBody(int index)
{
    if (index < -1 || index >= m_bodiesModel.rowCount()) {
        return;
    }
    if (m_selectedIndex != index) {
        m_selectedIndex = index;
        emit selectedIndexChanged();
    }
}

double Simulation::currentFrameRate() const
{
    return m_lastFrameRate;
}

double Simulation::driftedEnergy() const
{
    const double baseEnergy = m_initialEnergy;
    if (std::isnan(baseEnergy)) {
        return 0.0;
    }
    return approxEnergy() - baseEnergy;
}

int Simulation::selectedIndex() const
{
    return m_selectedIndex;
}

bool Simulation::trailsEnabled() const
{
    return m_trailsEnabled;
}

void Simulation::setTrailsEnabled(bool enabled)
{
    if (m_trailsEnabled == enabled) {
        return;
    }

    m_trailsEnabled = enabled;
    if (!m_trailsEnabled) {
        clearTrails();
    }
    emit trailsEnabledChanged();
}

void Simulation::clearTrails()
{
    const auto currentBodies = m_bodiesModel.bodies();
    if (currentBodies.isEmpty()) {
        return;
    }

    QVector<Body> updated = currentBodies;
    bool changed = false;
    for (Body &body : updated) {
        if (!body.trail.isEmpty()) {
            body.trail.clear();
            changed = true;
        }
    }

    if (!changed) {
        return;
    }

    m_bodiesModel.setBodies(updated);
    emit bodiesChanged();
}

bool Simulation::quickSave()
{
    const QString path = storageFilePath();
    QFileInfo info(path);
    QDir dir = info.dir();
    if (!dir.exists() && !dir.mkpath(QStringLiteral("."))) {
        emit warningGenerated(QStringLiteral("Failed to access save directory"));
        return false;
    }

    QJsonObject root;
    root.insert(QStringLiteral("params"), serializeParams());

    QJsonArray bodiesArray;
    const auto bodies = m_bodiesModel.bodies();
    bodiesArray.reserve(bodies.size());
    for (const Body &body : bodies) {
        bodiesArray.append(serializeBody(body));
    }
    root.insert(QStringLiteral("bodies"), bodiesArray);

    QFile file(path);
    if (!file.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
        emit warningGenerated(QStringLiteral("Unable to open save file"));
        return false;
    }

    const QJsonDocument document(root);
    file.write(document.toJson(QJsonDocument::Indented));
    file.close();

    emit infoGenerated(QStringLiteral("Scene saved (%1 bodies)").arg(bodies.size()));
    return true;
}

bool Simulation::quickLoad()
{
    const QString path = storageFilePath();
    QFile file(path);
    if (!file.exists()) {
        emit warningGenerated(QStringLiteral("No saved scene found"));
        return false;
    }

    if (!file.open(QIODevice::ReadOnly)) {
        emit warningGenerated(QStringLiteral("Unable to read save file"));
        return false;
    }

    QJsonParseError error;
    const QJsonDocument document = QJsonDocument::fromJson(file.readAll(), &error);
    file.close();
    if (document.isNull()) {
        emit warningGenerated(QStringLiteral("Failed to parse save file: %1").arg(error.errorString()));
        return false;
    }

    const QJsonObject root = document.object();
    const QJsonObject paramsObject = root.value(QStringLiteral("params")).toObject();
    const QJsonArray bodiesArray = root.value(QStringLiteral("bodies")).toArray();

    QVector<Body> loadedBodies;
    loadedBodies.reserve(bodiesArray.size());
    for (const QJsonValue &value : bodiesArray) {
        if (!value.isObject()) {
            continue;
        }
        loadedBodies.append(deserializeBody(value.toObject()));
    }

    const bool targetPaused = paramsObject.value(QStringLiteral("paused")).toBool(true);
    setPaused(true);
    applyParams(paramsObject);

    m_bodiesModel.setBodies(loadedBodies);
    m_selectedIndex = -1;
    emit selectedIndexChanged();

    m_accumulator = 0.0;
    m_lastFrameRate = 0.0;
    m_elapsedTimer.invalidate();
    markEnergyDirty();
    emit frameRateChanged();
    emit bodiesChanged();

    setPaused(targetPaused);
    emit infoGenerated(QStringLiteral("Scene loaded (%1 bodies)").arg(loadedBodies.size()));
    return true;
}

void Simulation::onFrame()
{
    if (!m_elapsedTimer.isValid()) {
        m_elapsedTimer.start();
        return;
    }

    const qint64 nanos = m_elapsedTimer.nsecsElapsed();
    m_elapsedTimer.restart();
    const double seconds = static_cast<double>(nanos) / 1'000'000'000.0;
    if (seconds > std::numeric_limits<double>::epsilon()) {
        const double instantFps = 1.0 / seconds;
        const double smoothed = m_lastFrameRate > 0.0 ? (0.9 * m_lastFrameRate + 0.1 * instantFps) : instantFps;
        if (!qFuzzyCompare(m_lastFrameRate, smoothed)) {
            m_lastFrameRate = smoothed;
            emit frameRateChanged();
        }
    }
    tick(seconds);
}

void Simulation::stepIntegration(double stepDt, bool recordTrail)
{
    auto bodies = m_bodiesModel.bodies();
    if (bodies.isEmpty()) {
        return;
    }

    const int count = bodies.size();
    QVector<QVector2D> accelerations(count, QVector2D());
    const double softening = m_params.softeningEps;
    const double softeningSq = softening * softening;

    for (int i = 0; i < count; ++i) {
        if (!bodies[i].alive || bodies[i].mass <= 0.0) {
            continue;
        }
        for (int j = i + 1; j < count; ++j) {
            if (!bodies[j].alive || bodies[j].mass <= 0.0) {
                continue;
            }

            const QVector2D delta = bodies[j].pos - bodies[i].pos;
            const double distanceSq = QVector2D::dotProduct(delta, delta);
            const double softened = distanceSq + softeningSq;
            if (softened <= 0.0) {
                continue;
            }

            const double invSoftened = 1.0 / std::sqrt(softened);
            const double invSoftened3 = invSoftened * invSoftened * invSoftened;
            const QVector2D scaled = delta * (m_params.G * invSoftened3);

            accelerations[i] += scaled * bodies[j].mass;
            accelerations[j] -= scaled * bodies[i].mass;
        }
    }

    bool accelClamped = false;
    for (int i = 0; i < accelerations.size(); ++i) {
        auto &acc = accelerations[i];
        const double length = acc.length();
        if (length > MaxAcceleration && acc.normalize()) {
            acc *= MaxAcceleration;
            accelClamped = true;
        }
    }

    bool speedClamped = false;
    for (int i = 0; i < count; ++i) {
        auto &body = bodies[i];
        if (!body.alive || body.mass <= 0.0) {
            continue;
        }

        body.vel += accelerations[i] * stepDt;
        const double speed = body.vel.length();
        if (speed > MaxSpeed && body.vel.normalize()) {
            body.vel *= MaxSpeed;
            speedClamped = true;
        }

        body.pos += body.vel * stepDt;
    }

    bool selectionChanged = false;
    const bool merged = handleCollisions(bodies, recordTrail, selectionChanged);

    for (auto &body : bodies) {
        rebuildTrail(body, recordTrail);
    }

    const int previousCount = m_bodiesModel.rowCount();
    if (merged || bodies.size() != previousCount) {
        m_bodiesModel.setBodies(bodies);
    } else {
        for (int i = 0; i < bodies.size(); ++i) {
            m_bodiesModel.setBody(i, bodies.at(i));
        }
    }

    selectionChanged |= ensureSelectionValid(m_bodiesModel.rowCount());
    if (selectionChanged) {
        emit selectedIndexChanged();
    }

    if (accelClamped) {
        emitClampWarning(QStringLiteral("Acceleration clamped to maxAccel"));
    }
    if (speedClamped) {
        emitClampWarning(QStringLiteral("Speed clamped to maxSpeed"));
    }

    const int updatedCount = m_bodiesModel.rowCount();
    if (updatedCount == 0) {
        if (!m_energyDirty) {
            markEnergyDirty();
        }
    } else {
        if (m_energyDirty) {
            m_initialEnergy = approxEnergy();
            m_energyDirty = false;
        }
        emit energyDriftChanged();
    }
}

void Simulation::rebuildTrail(Body &body, bool recordTrail) const
{
    if (!m_trailsEnabled || m_params.trailMaxPoints <= 0) {
        body.trail.clear();
        return;
    }

    if (!recordTrail) {
        return;
    }

    body.trail.append(QPointF(body.pos.x(), body.pos.y()));
    enforceTrailLimit(body);
}

QVariant Simulation::bodyToVariant(const Body &body) const
{
    QVariantMap map;
    map.insert(QStringLiteral("mass"), body.mass);
    map.insert(QStringLiteral("pos"), QVariant::fromValue(QPointF(body.pos.x(), body.pos.y())));
    map.insert(QStringLiteral("vel"), QVariant::fromValue(QPointF(body.vel.x(), body.vel.y())));
    map.insert(QStringLiteral("radius"), body.radius);
    map.insert(QStringLiteral("color"), body.color);
    map.insert(QStringLiteral("trail"), trailToVariant(body.trail));
    map.insert(QStringLiteral("alive"), body.alive);
    return map;
}

bool Simulation::handleCollisions(QVector<Body> &bodies, bool recordTrail, bool &selectionChanged)
{
    Q_UNUSED(recordTrail);

    if (bodies.size() < 2) {
        return false;
    }

    const int count = bodies.size();
    QVector<bool> remove(count, false);
    bool merged = false;

    for (int i = 0; i < count; ++i) {
        auto &a = bodies[i];
        if (remove[i] || !a.alive || a.mass <= 0.0) {
            continue;
        }
        for (int j = i + 1; j < count; ++j) {
            auto &b = bodies[j];
            if (remove[j] || !b.alive || b.mass <= 0.0) {
                continue;
            }

            const QVector2D delta = b.pos - a.pos;
            const double distance = delta.length();
            const double threshold = a.radius + b.radius;
            if (distance > threshold) {
                continue;
            }

            const double totalMass = a.mass + b.mass;
            if (totalMass <= 0.0) {
                remove[j] = true;
                continue;
            }

            const QVector2D momentumBefore = a.mass * a.vel + b.mass * b.vel;

            Body mergedBody;
            mergedBody.mass = totalMass;
            mergedBody.vel = (a.mass * a.vel + b.mass * b.vel) / totalMass;
            mergedBody.pos = (a.mass * a.pos + b.mass * b.pos) / totalMass;
            mergedBody.radius = std::sqrt(std::max(0.0, a.radius * a.radius + b.radius * b.radius));
            mergedBody.color = (a.mass >= b.mass) ? a.color : b.color;
            mergedBody.alive = a.alive || b.alive;
            mergedBody.trail = a.trail;
            mergedBody.trail += b.trail;
            enforceTrailLimit(mergedBody);

            bodies[i] = mergedBody;
            remove[j] = true;
            b.alive = false;
            merged = true;

            if (m_selectedIndex == j) {
                selectionChanged = true;
            }

            const QVector2D momentumAfter = mergedBody.mass * mergedBody.vel;
            const double momentumDelta = (momentumAfter - momentumBefore).length();
            qInfo().nospace() << "Merge: masses " << a.mass << " + " << b.mass
                              << " -> " << mergedBody.mass
                              << ", momentum delta " << momentumDelta;
        }
    }

    if (!merged) {
        return false;
    }

    QVector<Body> compacted;
    compacted.reserve(count);
    int removedBeforeSelected = 0;
    for (int index = 0; index < count; ++index) {
        if (remove[index]) {
            if (m_selectedIndex > index) {
                ++removedBeforeSelected;
            }
            continue;
        }
        compacted.append(bodies.at(index));
    }

    if (m_selectedIndex >= 0 && m_selectedIndex < count) {
        if (remove[m_selectedIndex]) {
            m_selectedIndex = -1;
            selectionChanged = true;
        } else {
            const int newSelected = m_selectedIndex - removedBeforeSelected;
            if (newSelected != m_selectedIndex) {
                m_selectedIndex = newSelected;
                selectionChanged = true;
            }
        }
    }

    bodies = compacted;
    markEnergyDirty();
    return true;
}

void Simulation::emitClampWarning(const QString &message)
{
    emit warningGenerated(message);
}

void Simulation::enforceTrailLimit(Body &body) const
{
    if (!m_trailsEnabled || m_params.trailMaxPoints <= 0) {
        body.trail.clear();
        return;
    }

    const int maxPoints = m_params.trailMaxPoints;
    if (body.trail.size() <= maxPoints) {
        return;
    }

    while (body.trail.size() > maxPoints) {
        for (int i = 1; i < body.trail.size() && body.trail.size() > maxPoints; ++i) {
            body.trail.remove(i);
        }
        if (body.trail.size() > maxPoints) {
            body.trail.remove(0, body.trail.size() - maxPoints);
        }
    }
}

bool Simulation::ensureSelectionValid(int bodyCount)
{
    if (m_selectedIndex < 0) {
        return false;
    }
    if (bodyCount == 0 || m_selectedIndex >= bodyCount) {
        m_selectedIndex = -1;
        return true;
    }
    return false;
}

void Simulation::markEnergyDirty()
{
    m_initialEnergy = std::numeric_limits<double>::quiet_NaN();
    m_energyDirty = true;
    emit energyDriftChanged();
}

QString Simulation::storageFilePath() const
{
    const QString baseDir = QStandardPaths::writableLocation(QStandardPaths::AppDataLocation);
    QDir dir(baseDir);
    if (!dir.exists()) {
        dir.mkpath(QStringLiteral("."));
    }
    return dir.filePath(QStringLiteral("gravity_sandbox_scene.json"));
}

QJsonObject Simulation::serializeParams() const
{
    QJsonObject object;
    object.insert(QStringLiteral("G"), m_params.G);
    object.insert(QStringLiteral("dt"), m_params.dt);
    object.insert(QStringLiteral("substeps"), m_params.substeps);
    object.insert(QStringLiteral("softeningEps"), m_params.softeningEps);
    object.insert(QStringLiteral("trailMaxPoints"), m_params.trailMaxPoints);
    object.insert(QStringLiteral("timeScale"), m_timeScale);
    object.insert(QStringLiteral("pixelsPerMeter"), m_pixelsPerMeter);
    object.insert(QStringLiteral("trailsEnabled"), m_trailsEnabled);
    object.insert(QStringLiteral("paused"), m_paused);
    return object;
}

QJsonObject Simulation::serializeBody(const Body &body) const
{
    QJsonObject object;
    object.insert(QStringLiteral("mass"), body.mass);

    QJsonArray posArray;
    posArray.append(body.pos.x());
    posArray.append(body.pos.y());
    object.insert(QStringLiteral("pos"), posArray);

    QJsonArray velArray;
    velArray.append(body.vel.x());
    velArray.append(body.vel.y());
    object.insert(QStringLiteral("vel"), velArray);

    object.insert(QStringLiteral("radius"), body.radius);

    QJsonArray colorArray;
    colorArray.append(body.color.red());
    colorArray.append(body.color.green());
    colorArray.append(body.color.blue());
    colorArray.append(body.color.alpha());
    object.insert(QStringLiteral("colorRGBA"), colorArray);

    object.insert(QStringLiteral("alive"), body.alive);
    return object;
}

Body Simulation::deserializeBody(const QJsonObject &object) const
{
    Body body;
    body.mass = object.value(QStringLiteral("mass")).toDouble(1.0);

    const QJsonArray posArray = object.value(QStringLiteral("pos")).toArray();
    if (posArray.size() >= 2) {
        body.pos = QVector2D(posArray.at(0).toDouble(0.0), posArray.at(1).toDouble(0.0));
    }

    const QJsonArray velArray = object.value(QStringLiteral("vel")).toArray();
    if (velArray.size() >= 2) {
        body.vel = QVector2D(velArray.at(0).toDouble(0.0), velArray.at(1).toDouble(0.0));
    }

    body.radius = object.value(QStringLiteral("radius")).toDouble(5.0);

    const QJsonArray colorArray = object.value(QStringLiteral("colorRGBA")).toArray();
    if (colorArray.size() >= 3) {
        const int r = colorArray.at(0).toInt(255);
        const int g = colorArray.at(1).toInt(255);
        const int b = colorArray.at(2).toInt(255);
        const int a = colorArray.size() > 3 ? colorArray.at(3).toInt(255) : 255;
        body.color = QColor(r, g, b, a);
    }

    body.alive = object.value(QStringLiteral("alive")).toBool(true);
    body.trail.clear();
    return body;
}

void Simulation::applyParams(const QJsonObject &params)
{
    if (params.contains(QStringLiteral("G"))) {
        setG(params.value(QStringLiteral("G")).toDouble(m_params.G));
    }
    if (params.contains(QStringLiteral("dt"))) {
        setDt(params.value(QStringLiteral("dt")).toDouble(m_params.dt));
    }
    if (params.contains(QStringLiteral("substeps"))) {
        setSubsteps(params.value(QStringLiteral("substeps")).toInt(m_params.substeps));
    }
    if (params.contains(QStringLiteral("softeningEps"))) {
        setSofteningEps(params.value(QStringLiteral("softeningEps")).toDouble(m_params.softeningEps));
    }
    if (params.contains(QStringLiteral("trailMaxPoints"))) {
        setTrailMaxPoints(params.value(QStringLiteral("trailMaxPoints")).toInt(m_params.trailMaxPoints));
    }
    if (params.contains(QStringLiteral("timeScale"))) {
        setTimeScale(params.value(QStringLiteral("timeScale")).toDouble(m_timeScale));
    }
    if (params.contains(QStringLiteral("pixelsPerMeter"))) {
        setPixelsPerMeter(params.value(QStringLiteral("pixelsPerMeter")).toDouble(m_pixelsPerMeter));
    }
    if (params.contains(QStringLiteral("trailsEnabled"))) {
        setTrailsEnabled(params.value(QStringLiteral("trailsEnabled")).toBool(m_trailsEnabled));
    }
}

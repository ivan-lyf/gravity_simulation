#pragma once

#include <QElapsedTimer>
#include <QObject>
#include <QTimer>
#include <QString>
#include <QVariantList>
#include <QVector2D>
#include <QtGlobal>
#include <QPointF>
#include <QColor>
#include <QJsonObject>

#include <limits>

#include "BodiesModel.h"
#include "SceneParams.h"

class Simulation : public QObject {
    Q_OBJECT

    Q_PROPERTY(double G READ G WRITE setG NOTIFY GChanged)
    Q_PROPERTY(double dt READ dt WRITE setDt NOTIFY dtChanged)
    Q_PROPERTY(int substeps READ substeps WRITE setSubsteps NOTIFY substepsChanged)
    Q_PROPERTY(double softeningEps READ softeningEps WRITE setSofteningEps NOTIFY softeningEpsChanged)
    Q_PROPERTY(int trailMaxPoints READ trailMaxPoints WRITE setTrailMaxPoints NOTIFY trailMaxPointsChanged)
    Q_PROPERTY(bool paused READ paused WRITE setPaused NOTIFY pausedChanged)
    Q_PROPERTY(double timeScale READ timeScale WRITE setTimeScale NOTIFY timeScaleChanged)
    Q_PROPERTY(BodiesModel *bodiesModel READ bodiesModel CONSTANT)
    Q_PROPERTY(double pixelsPerMeter READ pixelsPerMeter WRITE setPixelsPerMeter NOTIFY pixelsPerMeterChanged)
    Q_PROPERTY(double frameRate READ currentFrameRate NOTIFY frameRateChanged)
    Q_PROPERTY(double energyDrift READ driftedEnergy NOTIFY energyDriftChanged)
    Q_PROPERTY(int selectedIndex READ selectedIndex NOTIFY selectedIndexChanged)
    Q_PROPERTY(bool trailsEnabled READ trailsEnabled WRITE setTrailsEnabled NOTIFY trailsEnabledChanged)

public:
    inline static constexpr double MaxAcceleration = 1.0e4;
    inline static constexpr double MaxSpeed = 2.0e3;

    explicit Simulation(QObject *parent = nullptr);

    double G() const;
    void setG(double value);

    double dt() const;
    void setDt(double value);

    int substeps() const;
    void setSubsteps(int value);

    double softeningEps() const;
    void setSofteningEps(double value);

    int trailMaxPoints() const;
    void setTrailMaxPoints(int value);

    bool paused() const;
    void setPaused(bool value);

    double timeScale() const;
    void setTimeScale(double value);

    double pixelsPerMeter() const;
    void setPixelsPerMeter(double value);

    BodiesModel *bodiesModel();

    Q_INVOKABLE void addBody(const Body &body);
    Q_INVOKABLE int addBodyParameters(double mass, const QPointF &position, const QPointF &velocity, double radius, const QColor &color);
    Q_INVOKABLE void removeSelected();
    Q_INVOKABLE void reset();
    Q_INVOKABLE void stepOnce();
    Q_INVOKABLE void tick(double realDt);
    Q_INVOKABLE QVariantList latestSnapshot() const;

    Q_INVOKABLE QVector2D conservedMomentum() const;
    Q_INVOKABLE double approxEnergy() const;

    Q_INVOKABLE void selectBody(int index);

    double currentFrameRate() const;
    double driftedEnergy() const;
    int selectedIndex() const;
    bool trailsEnabled() const;
    void setTrailsEnabled(bool enabled);

    Q_INVOKABLE void clearTrails();
    Q_INVOKABLE bool quickSave();
    Q_INVOKABLE bool quickLoad();

signals:
    void GChanged();
    void dtChanged();
    void substepsChanged();
    void softeningEpsChanged();
    void trailMaxPointsChanged();
    void pausedChanged();
    void timeScaleChanged();
    void pixelsPerMeterChanged();
    void frameRateChanged();
    void energyDriftChanged();
    void bodiesChanged();
    void selectedIndexChanged();
    void warningGenerated(const QString &message);
    void infoGenerated(const QString &message);
    void trailsEnabledChanged();

private slots:
    void onFrame();

private:
    void stepIntegration(double stepDt, bool recordTrail);
    void rebuildTrail(Body &body, bool recordTrail) const;
    QVariant bodyToVariant(const Body &body) const;
    bool handleCollisions(QVector<Body> &bodies, bool recordTrail, bool &selectionChanged);
    void enforceTrailLimit(Body &body) const;
    void emitClampWarning(const QString &message);
    bool ensureSelectionValid(int bodyCount);
    void markEnergyDirty();
    QString storageFilePath() const;
    QJsonObject serializeParams() const;
    QJsonObject serializeBody(const Body &body) const;
    Body deserializeBody(const QJsonObject &object) const;
    void applyParams(const QJsonObject &params);

    BodiesModel m_bodiesModel;
    SceneParams m_params;
    bool m_paused = false;
    double m_timeScale = 1.0;
    double m_pixelsPerMeter = 1.0;
    bool m_trailsEnabled = true;
    int m_selectedIndex = -1;

    QElapsedTimer m_elapsedTimer;
    QTimer m_frameTimer;
    double m_accumulator = 0.0;
    mutable double m_lastFrameRate = 0.0;
    double m_initialEnergy = std::numeric_limits<double>::quiet_NaN();
    mutable bool m_energyDirty = true;
};

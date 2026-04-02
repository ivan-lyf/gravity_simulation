#pragma once

#include <QColor>
#include <QMetaType>
#include <QPointF>
#include <QVector>
#include <QVector2D>

struct Body {
    double mass = 1.0;
    QVector2D pos;
    QVector2D vel;
    double radius = 10.0;
    QColor color = Qt::white;
    QVector<QPointF> trail;
    bool alive = true;
};

Q_DECLARE_METATYPE(Body)

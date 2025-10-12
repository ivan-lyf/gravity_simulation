#include "BodiesModel.h"

#include <QVariant>

namespace {
QVariant toVariantPoint(const QVector2D &vector)
{
    return QVariant::fromValue(QPointF(vector.x(), vector.y()));
}

QVariant toVariantTrail(const QVector<QPointF> &trail)
{
    QVariantList points;
    points.reserve(trail.size());
    for (const auto &point : trail) {
        points.append(QVariant::fromValue(point));
    }
    return points;
}
} // namespace

BodiesModel::BodiesModel(QObject *parent)
    : QAbstractListModel(parent)
{
}

int BodiesModel::rowCount(const QModelIndex &parent) const
{
    if (parent.isValid()) {
        return 0;
    }
    return m_bodies.size();
}

QVariant BodiesModel::data(const QModelIndex &index, int role) const
{
    if (!index.isValid() || index.row() < 0 || index.row() >= m_bodies.size()) {
        return {};
    }

    const auto &body = m_bodies.at(index.row());
    switch (role) {
    case MassRole:
        return body.mass;
    case PosRole:
        return toVariantPoint(body.pos);
    case VelRole:
        return toVariantPoint(body.vel);
    case RadiusRole:
        return body.radius;
    case ColorRole:
        return body.color;
    case TrailRole:
        return toVariantTrail(body.trail);
    case AliveRole:
        return body.alive;
    default:
        return {};
    }
}

QHash<int, QByteArray> BodiesModel::roleNames() const
{
    return {
        {MassRole, "mass"},
        {PosRole, "pos"},
        {VelRole, "vel"},
        {RadiusRole, "radius"},
        {ColorRole, "color"},
        {TrailRole, "trail"},
        {AliveRole, "alive"},
    };
}

const QVector<Body> &BodiesModel::bodies() const
{
    return m_bodies;
}

Body BodiesModel::bodyAt(int index) const
{
    if (index < 0 || index >= m_bodies.size()) {
        return {};
    }
    return m_bodies.at(index);
}

int BodiesModel::count() const
{
    return m_bodies.size();
}

void BodiesModel::setBodies(const QVector<Body> &bodies)
{
    beginResetModel();
    m_bodies = bodies;
    endResetModel();
    emit countChanged();
}

void BodiesModel::setBody(int index, const Body &body)
{
    if (index < 0 || index >= m_bodies.size()) {
        return;
    }
    m_bodies[index] = body;
    const QModelIndex modelIndex = createIndex(index, 0);
    emit dataChanged(modelIndex, modelIndex);
}

void BodiesModel::appendBody(const Body &body)
{
    const int index = m_bodies.size();
    beginInsertRows(QModelIndex(), index, index);
    m_bodies.append(body);
    endInsertRows();
    emit countChanged();
}

void BodiesModel::removeBody(int index)
{
    if (index < 0 || index >= m_bodies.size()) {
        return;
    }
    beginRemoveRows(QModelIndex(), index, index);
    m_bodies.removeAt(index);
    endRemoveRows();
    emit countChanged();
}

void BodiesModel::clear()
{
    if (m_bodies.isEmpty()) {
        return;
    }
    beginResetModel();
    m_bodies.clear();
    endResetModel();
    emit countChanged();
}

QVariantMap BodiesModel::get(int index) const
{
    QVariantMap result;
    if (index < 0 || index >= m_bodies.size()) {
        return result;
    }

    const Body &body = m_bodies.at(index);
    result.insert(QStringLiteral("mass"), body.mass);
    result.insert(QStringLiteral("pos"), QVariant::fromValue(QPointF(body.pos.x(), body.pos.y())));
    result.insert(QStringLiteral("vel"), QVariant::fromValue(QPointF(body.vel.x(), body.vel.y())));
    result.insert(QStringLiteral("radius"), body.radius);
    result.insert(QStringLiteral("color"), body.color.name(QColor::HexRgb));
    result.insert(QStringLiteral("trail"), toVariantTrail(body.trail));
    result.insert(QStringLiteral("alive"), body.alive);
    return result;
}

#pragma once

#include <QAbstractListModel>
#include <QVariantMap>

#include "Body.h"

class BodiesModel : public QAbstractListModel {
    Q_OBJECT

public:
    enum BodyRoles {
        MassRole = Qt::UserRole + 1,
        PosRole,
        VelRole,
        RadiusRole,
        ColorRole,
        TrailRole,
        AliveRole
    };

    explicit BodiesModel(QObject *parent = nullptr);

    int rowCount(const QModelIndex &parent = {}) const override;
    QVariant data(const QModelIndex &index, int role) const override;
    QHash<int, QByteArray> roleNames() const override;

    const QVector<Body> &bodies() const;
    Body bodyAt(int index) const;

    void setBodies(const QVector<Body> &bodies);
    void setBody(int index, const Body &body);
    void appendBody(const Body &body);
    void removeBody(int index);
    void clear();

    Q_INVOKABLE QVariantMap get(int index) const;

private:
    QVector<Body> m_bodies;
};

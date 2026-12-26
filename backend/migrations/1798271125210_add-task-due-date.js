/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
    pgm.addColumn('tasks', {
        due_date: {
            type: 'date',
            notNull: false,
        },
    });
};

export const down = (pgm) => {
    pgm.dropColumn('tasks', 'due_date');
};

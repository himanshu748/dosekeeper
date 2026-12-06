#ifndef SPAWN_RETRY_H
#define SPAWN_RETRY_H

#include <stdbool.h>
#include <stdint.h>
#include <sys/types.h>

#define SPAWN_RETRY_NS 100000000ULL

static inline bool spawn_retry_due(pid_t child, uint64_t retry_at, uint64_t now)
{
    return child < 0 && now >= retry_at;
}

#endif

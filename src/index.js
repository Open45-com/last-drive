import { fleet, requests } from './sample.js'
import { withdraw } from './engine.js'

export function simulate({ vehicleId }) {
  return {
    source: 'Last Drive synthetic baseline only',
    vehicleId,
    changes: withdraw(fleet, requests, vehicleId),
  }
}

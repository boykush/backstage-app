export interface Config {
  /**
   * Inputs for the cost formula `unitPrice × quantity`, read by the Cost Insights API.
   * @visibility frontend
   */
  costFormulas?: Array<{
    /**
     * Key of `costInsights.products`.
     * @visibility frontend
     */
    product: string;
    /**
     * Catalog entity ref the cost belongs to, e.g. `resource:default/doks-cluster`.
     * @visibility frontend
     */
    entity: string;
    /**
     * Price per unit, in USD per month.
     * @visibility frontend
     */
    unitPrice: number;
    /**
     * @visibility frontend
     */
    quantity: number;
  }>;
}
